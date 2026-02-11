import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { AlertTriangle, TrendingUp, DollarSign, Activity, Calendar, Filter, Download, FileText, Image as ImageIcon } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import _ from 'lodash';
import { aggregateData, getStats } from '../utils/processData';

const KPI_CARD = ({ title, value, subtext, icon: Icon, type }) => (
    <div className={`kpi-card ${type}`}>
        <div className="kpi-header">
            <span className="kpi-title">{title}</span>
            <Icon size={20} className="kpi-icon" />
        </div>
        <div className="kpi-value">{value}</div>
        <div className="kpi-subtext">{subtext}</div>
    </div>
);

const DateInput = ({ label, value, onChange }) => (
    <div className="date-input-group">
        <label>{label}</label>
        <div className="date-field">
            <Calendar size={16} className="date-icon" />
            <input type="date" value={value} onChange={(e) => onChange(e.target.value)} />
        </div>
    </div>
);

const Dashboard = ({ data }) => {
    const dashboardRef = React.useRef(null);
    const tableRef = React.useRef(null);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [propertyType, setPropertyType] = useState('All');
    const [zone, setZone] = useState('All'); // Zone state

    // Extract unique zones from data
    const availableZones = useMemo(() => {
        if (!data || !data.kyc) return [];
        const zones = new Set(data.kyc.map(d => d.zone).filter(z => z && z !== 'Unknown Zone'));
        return Array.from(zones).sort();
    }, [data]);

    // 1. Aggregate Data based on Date Filter and Property Type
    const aggregatedData = useMemo(() => {
        if (!data.kyc && Array.isArray(data)) return data;
        return aggregateData(data, { startDate, endDate, propertyType, zone }); // Pass filters
    }, [data, startDate, endDate, propertyType, zone]);

    // 2. Compute Stats based on Aggregated Data
    const stats = useMemo(() => {
        const computed = getStats(aggregatedData);
        const totalKyc = _.sumBy(aggregatedData, 'kycCount');
        const avgCov = _.meanBy(aggregatedData, 'covPct')?.toFixed(1) || 0;
        const totalColl = _.sumBy(aggregatedData, 'uccCollected');
        const totalReceipts = _.sumBy(aggregatedData, 'uccCount') || 0;

        // OLD: Collection Efficiency (Collected / Demand)
        // const totalTarget = _.sumBy(aggregatedData, 'uccTarget');
        // const avgUcc = totalTarget > 0 ? ((totalColl / totalTarget) * 100).toFixed(1) : 0;

        // NEW: Payment Coverage (Receipts / Mapped Properties)
        const avgUcc = totalKyc > 0 ? ((totalReceipts / totalKyc) * 100).toFixed(1) : 0;

        return { ...computed, totalKyc, avgCov, totalColl, avgUcc, totalReceipts };
    }, [aggregatedData]);

    // Operational Gaps Logic
    const gaps = useMemo(() => {
        const list = [];
        aggregatedData.forEach(row => {
            if (row.covPct < 60) list.push({ type: 'Critical Coverage', msg: `Ward ${row.ward}: Critical Coverage (only ${row.covPct}%)` });
        });
        return list.slice(0, 5);
    }, [aggregatedData]);

    const handleDownloadImage = async () => {
        const element = dashboardRef.current;
        if (!element) return;

        try {
            const canvas = await html2canvas(element, {
                scale: 2, // High resolution
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });

            const link = document.createElement('a');
            link.download = `Performance_Report_${new Date().toISOString().split('T')[0]}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (error) {
            console.error('Error generating image:', error);
        }
    };

    const handleDownloadPDF = async () => {
        const element = dashboardRef.current;
        if (!element) return;

        try {
            const canvas = await html2canvas(element, {
                scale: 2, // High resolution
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'a4',
            });

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const imgProperties = pdf.getImageProperties(imgData);
            const imgWidth = imgProperties.width;
            const imgHeight = imgProperties.height;

            // Calculate ratio to fit page
            const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
            const finalWidth = imgWidth * ratio;
            const finalHeight = imgHeight * ratio;

            // Center the image
            const x = (pdfWidth - finalWidth) / 2;
            const y = (pdfHeight - finalHeight) / 2;

            pdf.addImage(imgData, 'PNG', x, y, finalWidth, finalHeight);
            pdf.save(`Performance_Report_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generating PDF:', error);
        }
    };

    const handleDownloadTablePDF = async () => {
        const element = tableRef.current;
        if (!element) return;

        try {
            const canvas = await html2canvas(element, {
                scale: 2, // High resolution
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'a4',
            });

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const imgProperties = pdf.getImageProperties(imgData);
            const imgWidth = imgProperties.width;
            const imgHeight = imgProperties.height;

            // Calculate ratio to fit page
            const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
            const finalWidth = imgWidth * ratio;
            const finalHeight = imgHeight * ratio;

            // Center the image
            const x = (pdfWidth - finalWidth) / 2;
            const y = (pdfHeight - finalHeight) / 2;

            pdf.addImage(imgData, 'PNG', x, y, finalWidth, finalHeight);
            pdf.save(`Ward_Performance_Matrix_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generating Table PDF:', error);
        }
    };

    if (!data) {
        return <div className="loading">Loading dashboard data...</div>;
    }

    return (
        <div className="dashboard-container" ref={dashboardRef}>
            <header className="dashboard-header glass-panel">
                <div className="header-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <img src="/nagar-nigam.png" alt="Nagar Nigam Logo" style={{ height: '80px' }} />
                    <div style={{ textAlign: 'center' }}>
                        <h1>Integrated Operations Performance Report</h1>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <span className="date-badge">Generated: {new Date().toLocaleDateString()}</span>
                            {startDate && endDate && (
                                <span style={{ marginTop: '4px', fontSize: '0.9rem', fontWeight: '600', color: '#4b5563' }}>
                                    Period: {new Date(startDate).toLocaleDateString()} — {new Date(endDate).toLocaleDateString()}
                                </span>
                            )}
                        </div>
                    </div>
                    <img src="/NatureGreen_Logo.png" alt="Nature Green Logo" style={{ height: '80px' }} />
                </div>

                {/* Filters in Header */}
                <div className="filters-section" style={{ maxWidth: '800px', margin: '1rem auto 0', padding: 0, border: 'none' }}>
                    <div className="dates-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                        <DateInput label="Start Date" value={startDate} onChange={setStartDate} />
                        <DateInput label="End Date" value={endDate} onChange={setEndDate} />

                        {/* Zone Filter */}
                        <div className="date-input-group">
                            <label><Filter className="icon" size={14} /> Zone</label>
                            <select
                                value={zone}
                                onChange={(e) => setZone(e.target.value)}
                                style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #d1d5db' }}
                            >
                                <option value="All">All Zones</option>
                                {availableZones.map(z => (
                                    <option key={z} value={z}>{z}</option>
                                ))}
                            </select>
                        </div>

                        {/* Property Type Filter */}
                        <div className="date-input-group">
                            <label><Filter className="icon" size={14} /> Property Type</label>
                            <select
                                value={propertyType}
                                onChange={(e) => setPropertyType(e.target.value)}
                                style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #d1d5db' }}
                            >
                                <option value="All">All Types</option>
                                <option value="Residential">Residential</option>
                                <option value="Commercial">Commercial</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1rem' }}>
                        <button
                            onClick={handleDownloadImage}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                padding: '0.5rem 1rem', background: '#3b82f6', color: 'white',
                                border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500'
                            }}
                        >
                            <ImageIcon size={16} /> Export Image
                        </button>
                        <button
                            onClick={handleDownloadPDF}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                padding: '0.5rem 1rem', background: '#ef4444', color: 'white',
                                border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500'
                            }}
                        >
                            <FileText size={16} /> Export PDF
                        </button>
                        <button
                            onClick={handleDownloadTablePDF}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                padding: '0.5rem 1rem', background: '#10b981', color: 'white',
                                border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500'
                            }}
                        >
                            <FileText size={16} /> Export Table Only
                        </button>
                    </div>
                </div>
            </header>

            {/* Executive Summary */}
            <section className="summary-section">
                <h2>Executive Summary</h2>
                {/* Data Compatibility Warning - Removed */}

                <div className="kpi-grid">
                    <KPI_CARD
                        title="MAPPED KYC PROPERTY"
                        value={stats.totalKyc.toLocaleString()}
                        subtext="Total Registered"
                        icon={Activity}
                        type="neutral"
                    />
                    <KPI_CARD
                        title="POI Coverage"
                        value={`${stats.avgCov}%`}
                        subtext={stats.avgCov < 60 ? "Critical Status" : "Stable Status"}
                        icon={TrendingUp}
                        type={stats.avgCov >= 75 ? "success" : stats.avgCov < 60 ? "critical" : "warning"}
                    />
                    <KPI_CARD
                        title="Payment Compliance"
                        value={`${stats.avgUcc}%`}
                        subtext={`₹${stats.totalColl.toLocaleString()} Collected`}
                        icon={DollarSign}
                        type={stats.avgUcc >= 50 ? "success" : stats.avgUcc < 20 ? "critical" : "warning"}
                    />
                    {/* New KPI Card for Receipts */}
                    <KPI_CARD
                        title="Total Transactions"
                        value={stats.totalReceipts.toLocaleString()}
                        subtext="Receipts Generated"
                        icon={Calendar}
                        type="neutral"
                    />
                </div>
            </section>

            {/* Charts Section */}
            <section className="charts-section">
                <div className="chart-container glass-panel">
                    <h3>POI Coverage Performance (Top & Bottom 5)</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={[...stats.topCov, ...stats.botCov]} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                            <XAxis dataKey="ward" label={{ value: 'Ward', position: 'insideBottom', offset: -5 }} />
                            <YAxis label={{ value: '%', angle: -90, position: 'insideLeft' }} />
                            <Tooltip />
                            <Bar dataKey="covPct" name="Coverage %" fill="#8884d8">
                                {
                                    [...stats.topCov, ...stats.botCov].map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.covPct < 60 ? '#ef4444' : '#10b981'} />
                                    ))
                                }
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                <div className="insights-panel glass-panel">
                    <h3><AlertTriangle size={18} /> Operational Gaps & Insights</h3>
                    <ul className="insights-list">
                        {gaps.map((g, i) => (
                            <li key={i} className={`gap-item ${g.type.toLowerCase().replace(' ', '-')}`}>
                                <strong>{g.type}:</strong> {g.msg}
                            </li>
                        ))}
                        {gaps.length === 0 && <li>No critical anomalies detected.</li>}
                    </ul>
                </div>
            </section>

            {/* Ward Matrix Table */}
            <section className="table-section glass-panel" ref={tableRef}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                    <img src="/nagar-nigam.png" alt="Nagar Nigam Logo" style={{ height: '80px' }} />
                    <div style={{ textAlign: 'center' }}>
                        <h2 style={{ margin: 0 }}>Ward Performance Matrix</h2>
                        <h4 style={{ margin: '5px 0 0', color: '#666', fontWeight: 'normal' }}>Department: UCC & Operations</h4>
                    </div>
                    <img src="/NatureGreen_Logo.png" alt="Nature Green Logo" style={{ height: '80px' }} />
                </div>

                {/* Executive Summary Cards in Table Header */}
                <div className="kpi-grid" style={{ marginBottom: '1.5rem', gridTemplateColumns: 'repeat(4, 1fr)' }}>
                    <KPI_CARD
                        title="MAPPED KYC PROPERTY"
                        value={stats.totalKyc.toLocaleString()}
                        subtext="Total Registered"
                        icon={Activity}
                        type="neutral"
                    />
                    <KPI_CARD
                        title="POI Coverage"
                        value={`${stats.avgCov}%`}
                        subtext={stats.avgCov < 60 ? "Critical Status" : "Stable Status"}
                        icon={TrendingUp}
                        type={stats.avgCov >= 75 ? "success" : stats.avgCov < 60 ? "critical" : "warning"}
                    />
                    <KPI_CARD
                        title="Payment Compliance"
                        value={`${stats.avgUcc}%`}
                        subtext={`₹${stats.totalColl.toLocaleString()} Collected`}
                        icon={DollarSign}
                        type={stats.avgUcc >= 50 ? "success" : stats.avgUcc < 20 ? "critical" : "warning"}
                    />
                    <KPI_CARD
                        title="Total Transactions"
                        value={stats.totalReceipts.toLocaleString()}
                        subtext="Receipts Generated"
                        icon={Calendar}
                        type="neutral"
                    />
                </div>
                <div className="table-responsive">
                    <table>
                        <thead>
                            <tr style={{ color: 'white' }}>
                                <th rowSpan="3" style={{ background: '#312e81', color: 'white', fontWeight: 'bold', verticalAlign: 'middle', borderRight: '1px solid black' }}>Ward No.</th>
                                <th rowSpan="3" style={{ background: '#312e81', color: 'white', fontWeight: 'bold', verticalAlign: 'middle', borderRight: '1px solid black' }}>Ward Name</th>
                                <th colSpan="6" style={{ textAlign: 'center', background: '#1e3a8a', color: 'white', fontWeight: 'bold', borderLeft: '1px solid black', borderRight: '1px solid black' }}>OPERATIONS DEPT.</th>
                                <th colSpan="7" style={{ textAlign: 'center', background: '#064e3b', color: 'white', fontWeight: 'bold', borderLeft: '1px solid black' }}>UCC DEPT.</th>
                            </tr>
                            <tr>
                                {/* Operations Sub-header */}
                                <th colSpan="3" style={{ textAlign: 'center', background: '#2563eb', color: 'white', fontWeight: 'bold', borderLeft: '1px solid black', borderRight: '1px solid black' }}>MAPPED KYC PROPERTY</th>
                                <th colSpan="3" style={{ textAlign: 'center', background: '#2563eb', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>POI ACTIVITY</th>

                                {/* UCC Sub-header */}
                                <th colSpan="3" style={{ textAlign: 'center', background: '#059669', color: 'white', fontWeight: 'bold', borderLeft: '1px solid black', borderRight: '1px solid black' }}>Receipts</th>
                                <th colSpan="3" style={{ textAlign: 'center', background: '#059669', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Collection (₹)</th>
                                <th rowSpan="2" style={{ background: '#059669', color: 'white', fontWeight: 'bold', verticalAlign: 'middle' }}>Payment %</th>
                            </tr>
                            <tr>
                                {/* Sub-headers for Mapped */}
                                <th style={{ fontSize: '0.8em', background: '#3b82f6', color: 'white', fontWeight: 'bold', borderLeft: '1px solid black', borderRight: '1px solid black' }}>Res.</th>
                                <th style={{ fontSize: '0.8em', background: '#3b82f6', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Com.</th>
                                <th style={{ fontSize: '0.8em', background: '#3b82f6', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Total</th>

                                {/* Sub-headers for POI */}
                                <th style={{ fontSize: '0.8em', background: '#3b82f6', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Total</th>
                                <th style={{ fontSize: '0.8em', background: '#3b82f6', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Covered</th>
                                <th style={{ fontSize: '0.8em', background: '#3b82f6', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>%</th>

                                {/* Sub-headers for Receipts */}
                                <th style={{ fontSize: '0.8em', background: '#10b981', color: 'white', fontWeight: 'bold', borderLeft: '1px solid black', borderRight: '1px solid black' }}>Res.</th>
                                <th style={{ fontSize: '0.8em', background: '#10b981', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Com.</th>
                                <th style={{ fontSize: '0.8em', background: '#10b981', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Total</th>

                                {/* Sub-headers for Collection */}
                                <th style={{ fontSize: '0.8em', background: '#10b981', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Res.</th>
                                <th style={{ fontSize: '0.8em', background: '#10b981', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Com.</th>
                                <th style={{ fontSize: '0.8em', background: '#10b981', color: 'white', fontWeight: 'bold', borderRight: '1px solid black' }}>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {aggregatedData.map(row => {
                                const isCrit = row.covPct < 60 || row.uccPct < 50;
                                return (
                                    <tr key={row.ward} className={isCrit ? 'row-critical' : ''}>
                                        <td style={{ fontWeight: 'bold' }}>{row.ward}</td>
                                        <td>{row.wardName}</td>

                                        {/* Mapped Breakdown */}
                                        <td style={{ color: '#666' }}>{row.kycRes}</td>
                                        <td style={{ color: '#666' }}>{row.kycCom}</td>
                                        <td style={{ fontWeight: 'bold' }}>{row.kycCount}</td>

                                        {/* Coverage % */}
                                        {/* Coverage Breakdown */}
                                        <td style={{ color: '#666' }}>{row.covTotal ? row.covTotal.toLocaleString() : 0}</td>
                                        <td style={{ color: '#666' }}>{row.covCovered ? row.covCovered.toLocaleString() : 0}</td>
                                        <td>
                                            <span className={`badge ${row.covPct >= 90 ? 'good' : row.covPct < 60 ? 'bad' : 'mid'}`}>
                                                {row.covPct}%
                                            </span>
                                        </td>

                                        {/* Receipts Breakdown */}
                                        <td style={{ color: '#666' }}>{row.uccResCount || 0}</td>
                                        <td style={{ color: '#666' }}>{row.uccComCount || 0}</td>
                                        <td style={{ fontWeight: 'bold' }}>{row.uccCount || 0}</td>

                                        {/* Collection Breakdown */}
                                        <td style={{ color: '#666' }}>₹{row.uccRes ? row.uccRes.toLocaleString() : '0'}</td>
                                        <td style={{ color: '#666' }}>₹{row.uccCom ? row.uccCom.toLocaleString() : '0'}</td>
                                        <td style={{ fontWeight: 'bold' }}>₹{row.uccCollected.toLocaleString()}</td>

                                        {/* Pending */}


                                        {/* Payment % */}
                                        <td>
                                            <span className={`badge ${row.uccPct >= 85 ? 'good' : row.uccPct < 50 ? 'bad' : 'mid'}`}>
                                                {row.uccPct}%
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr style={{ background: '#e5e7eb', fontWeight: 'bold' }}>
                                <td colSpan={2}>TOTAL</td>

                                {/* Mapped Totals */}
                                <td>{_.sumBy(aggregatedData, 'kycRes')}</td>
                                <td>{_.sumBy(aggregatedData, 'kycCom')}</td>
                                <td>{_.sumBy(aggregatedData, 'kycCount')}</td>

                                {/* Coverage */}
                                {/* Coverage Totals */}
                                <td style={{ fontSize: '0.85em' }}>{_.sumBy(aggregatedData, 'covTotal').toLocaleString()}</td>
                                <td style={{ fontSize: '0.85em' }}>{_.sumBy(aggregatedData, 'covCovered').toLocaleString()}</td>
                                <td>{stats.avgCov}%</td>

                                {/* Receipts Totals */}
                                <td>{_.sumBy(aggregatedData, 'uccResCount')}</td>
                                <td>{_.sumBy(aggregatedData, 'uccComCount')}</td>
                                <td>{stats.totalReceipts.toLocaleString()}</td>

                                {/* Collection Totals */}
                                <td>₹{_.sumBy(aggregatedData, 'uccRes').toLocaleString()}</td>
                                <td>₹{_.sumBy(aggregatedData, 'uccCom').toLocaleString()}</td>
                                <td>₹{stats.totalColl.toLocaleString()}</td>

                                {/* Pending Total */}


                                {/* Payment % */}
                                <td>{stats.avgUcc}%</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </section>
        </div>
    );
};

export default Dashboard;
