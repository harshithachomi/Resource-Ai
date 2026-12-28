import React, { useCallback, useEffect, useState } from 'react';
import { FileText, Download, RefreshCw } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

export default function ReportsDatasetsPage() {
  const { permissions } = useAuth();
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState('resource');
  const [region, setRegion] = useState('All Regions');
  const [format, setFormat] = useState('pdf');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports');
      setReports(res.data.reports || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setGenerating(true);
    try {
      const res = await api.post('/reports/generate', {
        report_type: reportType,
        region,
        format,
      });
      setSuccessMsg(`Generated ${res.data.report?.report_name} (${format.toUpperCase()}).`);
      fetchReports();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadReport = async (report) => {
    setError('');
    try {
      const res = await api.get(`/reports/${report.id}/download`, { responseType: 'blob' });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeName = (report.report_name || `report_${report.id}`).replace(/[^a-zA-Z0-9_-]+/g, '_');
      link.download = `${safeName}.${report.format || 'pdf'}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          setError(parsed.error || 'Download failed.');
          return;
        } catch {
          // fall through
        }
      }
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <FileText size={26} style={{ color: 'var(--primary)' }} />
          <div>
            <h1 className="page-title">Reports</h1>
            <p className="page-subtitle">Generate and download PDF/CSV reports from verified database records</p>
          </div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={fetchReports} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <NoticeBanner variant="error" title="Report Error" message={error} />}
      {successMsg && <NoticeBanner variant="info" title="Report Generated" message={successMsg} />}

      {permissions.canManageReports && (
        <form onSubmit={handleGenerateReport} className="card control-bar" style={{ marginBottom: 18 }}>
          <div className="field-group">
            <label className="field-label">Report Type</label>
            <select className="select" value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <option value="resource">Overall Resource Report</option>
              <option value="water">Water Resource Report</option>
              <option value="electricity">Electricity Resource Report</option>
              <option value="prediction">Prediction Results Report</option>
              <option value="model_performance">Model Performance Report</option>
              <option value="shortage">Shortage Alert Report</option>
              <option value="allocation">Allocation Report</option>
              <option value="simulation">Simulation Report</option>
            </select>
          </div>

          <div className="field-group">
            <label className="field-label">Region</label>
            <select className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="All Regions">All Regions</option>
              <option value="Karnataka">Karnataka</option>
              <option value="Maharashtra">Maharashtra</option>
              <option value="Tamil Nadu">Tamil Nadu</option>
              <option value="Gujarat">Gujarat</option>
            </select>
          </div>

          <div className="field-group">
            <label className="field-label">Format</label>
            <select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="pdf">PDF</option>
              <option value="csv">CSV</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary" disabled={generating}>
            <FileText size={15} /> {generating ? 'Generating...' : 'Generate Report'}
          </button>
        </form>
      )}

      <div className="card">
        <h2 className="section-title">Generated Reports ({reports.length})</h2>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading reports...
          </div>
        ) : reports.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No reports generated yet. Use the form above to generate a PDF or CSV report.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '8px' }}>Report Name</th>
                  <th style={{ padding: '8px' }}>Type</th>
                  <th style={{ padding: '8px' }}>Format</th>
                  <th style={{ padding: '8px' }}>Generated By</th>
                  <th style={{ padding: '8px' }}>Date</th>
                  <th style={{ padding: '8px' }}>File</th>
                  <th style={{ padding: '8px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{r.report_name}</td>
                    <td style={{ padding: '8px', textTransform: 'capitalize' }}>
                      {String(r.report_type || 'resource').replace('_', ' ')}
                    </td>
                    <td style={{ padding: '8px', textTransform: 'uppercase' }}>{r.format}</td>
                    <td style={{ padding: '8px' }}>{r.generated_by_email || 'System'}</td>
                    <td style={{ padding: '8px' }}>
                      {r.created_at ? new Date(r.created_at).toLocaleString() : 'Not available'}
                    </td>
                    <td style={{ padding: '8px' }}>
                      <StatusBadge label={r.file_exists ? 'Ready' : 'File Missing'} tone={r.file_exists ? 'Loaded' : 'Warning'} />
                    </td>
                    <td style={{ padding: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        onClick={() => handleDownloadReport(r)}
                        disabled={!r.file_exists}
                        title={r.file_exists ? 'Download file' : 'File not present on disk'}
                      >
                        <Download size={13} /> Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
