
import Papa from 'papaparse';
import _ from 'lodash';

export const parseCSV = (file) => {
    return new Promise((resolve, reject) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            transformHeader: h => h.trim(), // Robustness: Clean headers
            complete: (results) => resolve(results.data),
            error: (error) => reject(error),
        });
    });
};

const cleanWard = (wardStr) => {
    if (!wardStr) return null;
    const match = wardStr.toString().match(/(\d+)/);
    return match ? parseInt(match[1], 10) : null;
};

// New Helper to capture full name
const getWardName = (wardStr) => {
    return wardStr ? wardStr.toString().trim() : '';
};

const parseDate = (dateStr) => {
    if (!dateStr) return null;
    const parts = dateStr.replace(/\//g, '-').split('-');
    if (parts.length === 3) {
        return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`); // YYYY-MM-DD
    }
    return null;
};

// Robust column getter
const getCol = (row, candidates) => {
    const keys = Object.keys(row);
    for (const c of candidates) {
        const found = keys.find(k => k.toLowerCase() === c.toLowerCase());
        if (found) return row[found];
    }
    return null;
};

// Helper to normalize Property Type
const normType = (t) => {
    if (!t) return 'Other';
    const s = t.toLowerCase();
    if (s.includes('residential')) return 'Residential';
    if (s.includes('commercial')) return 'Commercial';
    return 'Other';
};

export const processFiles = async (kycFile, poiFile, uccFile) => {
    try {
        const kycRaw = await parseCSV(kycFile);
        const poiRaw = await parseCSV(poiFile);
        const uccRaw = await parseCSV(uccFile);

        // Map to store Ward Number -> Full Name mapping
        // We prioritize KYC file names as they are usually cleaner, but will fallback to others
        const wardNames = {};

        const updateName = (wNum, wName) => {
            if (!wardNames[wNum] && wName) wardNames[wNum] = wName;
        };

        // Normalize and return raw data
        const kyc = kycRaw.map(row => {
            const wName = getCol(row, ['Ward Name', 'Ward']);
            const w = cleanWard(wName);
            updateName(w, wName);
            // If explicit count exists, use it. Otherwise, count the row as 1 (for customer dump).
            const countStr = getCol(row, ['Customer Count', 'Completed KYC']);
            const count = countStr ? parseInt(countStr, 10) : 1;
            const demand = parseFloat(getCol(row, ['Gazette Monthly Rate', 'Monthly Rate']) || 0);
            const rawType = getCol(row, ['Property Type Name', 'Property Type']) || 'Other';
            const zone = getCol(row, ['Zone Name', 'Zone']) || 'Unknown Zone'; // Capture Zone

            return {
                ward: w,
                count: count,
                demand: demand,
                type: normType(rawType),
                zone: zone.toString().trim()
            };
        }).filter(d => d.ward);

        const poi = poiRaw.map(row => {
            const wName = getCol(row, ['Ward Name', 'Ward']);
            const w = cleanWard(wName);
            updateName(w, wName);
            const zone = getCol(row, ['Zone Name', 'Zone']) || 'Unknown Zone';

            return {
                ward: w,
                date: parseDate(getCol(row, ['Date'])),
                total: parseFloat(getCol(row, ['Total']) || 0),
                covered: parseFloat(getCol(row, ['Covered']) || 0),
                zone: zone.toString().trim()
            };
        }).filter(d => d.ward);

        const ucc = uccRaw.map(row => {
            const wName = getCol(row, ['Ward Name', 'Ward']);
            const w = cleanWard(wName);
            updateName(w, wName);
            // Capture Property Type from UCC file
            const rawType = getCol(row, ['Property Type Name', 'Property Type']) || 'Other';
            const zone = getCol(row, ['Zone Name', 'Zone']) || 'Unknown Zone';

            return {
                ward: w,
                date: parseDate(getCol(row, ['Date'])),
                collected: parseFloat(getCol(row, ['Amount Collected', 'UCC Collected']) || 0), // Checked header: "Amount Collected"
                pending: parseFloat(getCol(row, ['Pending Dues', 'Pending UCC']) || 0),
                type: normType(rawType),
                zone: zone.toString().trim()
            };
        }).filter(d => d.ward);

        return { kyc, poi, ucc, wardNames };

    } catch (error) {
        console.error("Error processing files:", error);
        throw error;
    }
};

// Helper to aggregate data based on date range and property type
export const aggregateData = (data, filters = {}) => {
    const { startDate, endDate, propertyType, zone } = filters; // Add zone filter
    const { kyc, poi, ucc, wardNames } = data; // Destructure new wardNames map

    const isBetween = (d) => {
        if (!startDate && !endDate) return true;
        if (!d) return false;
        const time = d.getTime();
        const start = startDate ? new Date(startDate).setHours(0, 0, 0, 0) : -Infinity;
        const end = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : Infinity;
        return time >= start && time <= end;
    };

    // 1. KYC (Static + Property Type Filter + Splits)
    const kycMap = {};
    if (kyc) {
        kyc.forEach(d => {
            // Zone Filter
            if (zone && zone !== 'All' && d.zone !== zone) return;

            if (!kycMap[d.ward]) kycMap[d.ward] = { count: 0, resCount: 0, comCount: 0, demand: 0 };

            // Splits (Always calculate based on row type)
            if (d.type === 'Residential') kycMap[d.ward].resCount += d.count;
            if (d.type === 'Commercial') kycMap[d.ward].comCount += d.count;

            // Filtered Total (Property Type)
            let include = true;
            if (propertyType && propertyType !== 'All') {
                if (d.type !== propertyType) include = false;
            }
            if (include) {
                kycMap[d.ward].count += d.count;
                kycMap[d.ward].demand += d.demand;
            }
        });
    }

    // 2. POI (Dynamic) - No Property Type in POI usually? Assuming ignore for now or POI lacks type
    const poiMap = {};
    if (poi) {
        poi.forEach(d => {
            // Zone Filter for POI (if available) - Assuming POI might share ward-zone mapping logic if needed, 
            // but if specifically in file:
            if (zone && zone !== 'All') {
                // If POI doesn't have zone explicitly, we might miss filtering it correctly unless we map ward->zone.
                // Ideally POI has zone. If not, we might need a lookup. 
                // For now, assuming POI has zone as added above.
                if (d.zone && d.zone !== zone) return;
            }

            if (!isBetween(d.date)) return;
            if (!poiMap[d.ward]) poiMap[d.ward] = { total: 0, covered: 0 };
            poiMap[d.ward].total += d.total;
            poiMap[d.ward].covered += d.covered;
        });
    }

    // 3. UCC (Dynamic + Property Type Filter + Splits)
    const uccMap = {};
    if (ucc) {
        ucc.forEach(d => {
            // Zone Filter
            if (zone && zone !== 'All' && d.zone !== zone) return;

            if (!isBetween(d.date)) return;

            if (!uccMap[d.ward]) uccMap[d.ward] = { collected: 0, resColl: 0, comColl: 0, pending: 0, count: 0, resCount: 0, comCount: 0 };

            // Splits
            if (d.type === 'Residential') {
                uccMap[d.ward].resColl += d.collected;
                uccMap[d.ward].resCount += 1;
            }
            if (d.type === 'Commercial') {
                uccMap[d.ward].comColl += d.collected;
                uccMap[d.ward].comCount += 1;
            }

            // Filtered Total
            let include = true;
            if (propertyType && propertyType !== 'All') {
                if (d.type !== propertyType) include = false;
            }

            if (include) {
                uccMap[d.ward].collected += d.collected;
                uccMap[d.ward].pending += d.pending;
                uccMap[d.ward].count += 1; // Count receipt
            }
        });
    }

    // 4. Merge
    const allWards = _.union(
        Object.keys(kycMap),
        Object.keys(poiMap),
        Object.keys(uccMap)
    ).map(Number).sort((a, b) => a - b);

    return allWards.map(w => {
        const kData = kycMap[w] || { count: 0, resCount: 0, comCount: 0, demand: 0 };
        const p = poiMap[w] || { total: 0, covered: 0 };
        const u = uccMap[w] || { collected: 0, resColl: 0, comColl: 0, pending: 0, count: 0, resCount: 0, comCount: 0 };

        const covPct = p.total > 0 ? (p.covered / p.total) * 100 : 0;

        // New Calculation: UCC % based on Receipts / Mapped Properties
        const mappedProps = kData.count || 0;
        const receipts = u.count || 0;
        const uccPct = mappedProps > 0 ? (receipts / mappedProps) * 100 : 0;

        return {
            ward: w,
            wardName: wardNames[w] || `Ward ${w}`,

            kycCount: mappedProps,
            kycRes: kData.resCount,
            kycCom: kData.comCount,

            demand: kData.demand,
            covTotal: p.total,
            covCovered: p.covered,
            covPct: parseFloat(covPct.toFixed(1)),

            uccCollected: u.collected,
            uccRes: u.resColl,
            uccCom: u.comColl,

            uccPending: u.pending,
            uccCount: receipts,
            uccResCount: u.resCount,
            uccComCount: u.comCount,

            uccTarget: mappedProps,
            uccPct: parseFloat(uccPct.toFixed(1)),
        };
    });
};

export const getStats = (data) => {
    const topCov = _.orderBy(data, ['covPct'], ['desc']).slice(0, 5);
    const botCov = _.orderBy(data.filter(d => d.covTotal > 0), ['covPct'], ['asc']).slice(0, 5);

    const topUcc = _.orderBy(data, ['uccPct'], ['desc']).slice(0, 5);
    const botUcc = _.orderBy(data.filter(d => d.uccTarget > 0), ['uccPct'], ['asc']).slice(0, 5);

    return { topCov, botCov, topUcc, botUcc };
};
