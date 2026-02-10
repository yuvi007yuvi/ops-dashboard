
import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, Calendar } from 'lucide-react';

const FileInput = ({ label, onChange, file }) => (
    <div className="file-input-group">
        <label>{label}</label>
        <div className={`file-drop-area ${file ? 'active' : ''}`}>
            <input type="file" accept=".csv" onChange={(e) => onChange(e.target.files[0])} />
            <div className="file-status">
                {file ? (
                    <><CheckCircle size={20} color="#10b981" /><span className="file-name">{file.name}</span></>
                ) : (
                    <><Upload size={20} /><span className="placeholder">Choose CSV...</span></>
                )}
            </div>
        </div>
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

const FileUpload = ({ onGenerate }) => {
    const [kycFile, setKycFile] = useState(null);
    const [poiFile, setPoiFile] = useState(null);
    const [uccFile, setUccFile] = useState(null);

    const handleGenerate = () => {
        if (kycFile && poiFile && uccFile) {
            onGenerate(kycFile, poiFile, uccFile);
        }
    };

    return (
        <div className="upload-container glass-panel">
            <h2><FileText className="icon" /> Upload Data Files</h2>
            <div className="files-grid">
                <FileInput label="KYC Data (Households)" file={kycFile} onChange={setKycFile} />
                <FileInput label="Operational Coverage (POI)" file={poiFile} onChange={setPoiFile} />
                <FileInput label="UCC Collection (Export)" file={uccFile} onChange={setUccFile} />
            </div>
            <button
                className="generate-btn"
                disabled={!kycFile || !poiFile || !uccFile}
                onClick={handleGenerate}
            >
                GENERATE REPORT
            </button>
        </div>
    );
};

export default FileUpload;
