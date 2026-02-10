
import React, { useState } from 'react';
import FileUpload from './components/FileUpload';
import Dashboard from './components/Dashboard';
import { processFiles } from './utils/processData';
import { Loader2 } from 'lucide-react';

function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGenerate = async (kyc, poi, ucc, dateRange) => {
    setLoading(true);
    setError(null);
    try {
      const processedData = await processFiles(kyc, poi, ucc, dateRange);
      setData(processedData);
    } catch (err) {
      setError("Failed to process files. Please ensure they match the required format.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      {!data && !loading && (
        <div className="hero-section">
          <h1>Operations Intelligence Agent</h1>
          <p>Upload your operational datasets to generate real-time performance insights.</p>
          <FileUpload onGenerate={handleGenerate} />
          {error && <div className="error-message">{error}</div>}
        </div>
      )}

      {loading && (
        <div className="loader-container">
          <Loader2 className="animate-spin" size={48} color="#2563eb" />
          <p>Analyzing datasets & calculating KPIs...</p>
        </div>
      )}

      {data && !loading && (
        <div className="report-view">
          <button className="back-btn" onClick={() => setData(null)}>← Upload New Files</button>
          <Dashboard data={data} />
        </div>
      )}
    </div>
  );
}

export default App;
