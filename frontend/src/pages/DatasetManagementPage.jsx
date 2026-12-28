import React, { useCallback, useEffect, useState } from 'react';
import { Database, Upload, Trash2, RefreshCw, Eye } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

export default function DatasetManagementPage() {
  const { permissions } = useAuth();
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [resourceType, setResourceType] = useState('water');
  const [file, setFile] = useState(null);
  const [inspecting, setInspecting] = useState(false);
  const [previewDataset, setPreviewDataset] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchDatasets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/datasets');
      setDatasets(res.data.datasets || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDatasets();
  }, [fetchDatasets]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!file) {
      setError('Please select a CSV file to upload.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('resource_type', resourceType);
      const res = await api.post('/datasets/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccess(
        `Uploaded ${res.data.dataset?.dataset_name} (${res.data.dataset?.row_count} rows, ${res.data.dataset?.column_count} cols).`
      );
      setFile(null);
      fetchDatasets();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleInspect = async (id) => {
    setError('');
    setInspecting(true);
    try {
      const res = await api.get(`/datasets/${id}`);
      setPreviewDataset(res.data.dataset);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setInspecting(false);
    }
  };

  const handleDelete = async (id, name) => {
    setError('');
    setSuccess('');
    try {
      await api.delete(`/datasets/${id}`);
      setSuccess(`Removed dataset metadata for ${name}.`);
      fetchDatasets();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <Database size={26} style={{ color: 'var(--primary)' }} />
          <div>
            <h1 className="page-title">Dataset Management</h1>
            <p className="page-subtitle">
              Upload, validate, and preview CSV datasets (metadata stored in resourcetwin_db.datasets)
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={fetchDatasets} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <NoticeBanner variant="error" title="Dataset Error" message={error} />}
      {success && <NoticeBanner variant="info" title="Dataset Updated" message={success} />}

      {permissions.canUploadDatasets && (
        <form onSubmit={handleUpload} className="card control-bar" style={{ marginBottom: 18 }}>
          <div className="field-group">
            <label className="field-label">Resource Domain</label>
            <select
              className="select"
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value)}
            >
              <option value="water">Water</option>
              <option value="electricity">Electricity</option>
              <option value="food">Food</option>
            </select>
          </div>

          <div className="field-group" style={{ flex: 1 }}>
            <label className="field-label">Upload CSV File (max 16 MB)</label>
            <input
              type="file"
              accept=".csv"
              className="input"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={uploading}>
            <Upload size={15} /> {uploading ? 'Uploading...' : 'Upload CSV'}
          </button>
        </form>
      )}

      <div className="card">
        <h2 className="section-title">Registered Datasets ({datasets.length})</h2>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading datasets...
          </div>
        ) : datasets.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No datasets registered in resourcetwin_db yet.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '10px 8px' }}>Dataset Name</th>
                  <th style={{ padding: '10px 8px' }}>Resource</th>
                  <th style={{ padding: '10px 8px' }}>Rows</th>
                  <th style={{ padding: '10px 8px' }}>Status</th>
                  <th style={{ padding: '10px 8px' }}>Uploaded</th>
                  <th style={{ padding: '10px 8px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {datasets.map((ds) => (
                  <tr key={ds.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 600 }}>{ds.dataset_name}</td>
                    <td style={{ padding: '10px 8px', textTransform: 'capitalize' }}>{ds.resource_type}</td>
                    <td style={{ padding: '10px 8px' }}>{Number(ds.record_count || 0).toLocaleString()}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <StatusBadge label={ds.upload_status || 'validated'} />
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      {ds.created_at ? new Date(ds.created_at).toLocaleDateString() : 'Not available'}
                    </td>
                    <td style={{ padding: '10px 8px', display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        onClick={() => handleInspect(ds.id)}
                        disabled={inspecting}
                      >
                        <Eye size={13} /> Inspect
                      </button>
                      {permissions.canUploadDatasets && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '5px 10px', fontSize: 12, color: 'var(--danger)' }}
                          onClick={() => handleDelete(ds.id, ds.dataset_name)}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(previewDataset)}
        title={previewDataset?.dataset_name || 'Dataset Inspection'}
        onClose={() => setPreviewDataset(null)}
      >
        {previewDataset && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div className="grid-2">
              <div><strong>Rows:</strong> {Number(previewDataset.row_count || 0).toLocaleString()}</div>
              <div><strong>Columns:</strong> {previewDataset.column_count ?? 'N/A'}</div>
              <div><strong>Missing Values:</strong> {previewDataset.missing_values_count ?? 0}</div>
              <div><strong>Duplicate Rows:</strong> {previewDataset.duplicate_rows_count ?? 0}</div>
            </div>
            {previewDataset.model_compatibility?.checked && (
              <div style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)' }}>
                <strong>Model Feature Compatibility:</strong>{' '}
                {previewDataset.model_compatibility.compatible
                  ? 'Matches all required ML model input features'
                  : `Missing ${previewDataset.model_compatibility.missing_features.length} feature(s): ${previewDataset.model_compatibility.missing_features.slice(0, 5).join(', ')}`}
              </div>
            )}
            <div>
              <strong>Columns ({(previewDataset.columns || []).length}):</strong>
              <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 4 }}>
                {(previewDataset.columns || []).join(', ') || 'Not available'}
              </div>
            </div>
            {(previewDataset.preview_rows || []).length > 0 && (
              <div style={{ overflowX: 'auto', maxHeight: 220 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      {(previewDataset.columns || []).slice(0, 6).map((c) => (
                        <th key={c} style={{ padding: 4, textAlign: 'left' }}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewDataset.preview_rows.slice(0, 5).map((row, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid var(--border)' }}>
                        {(previewDataset.columns || []).slice(0, 6).map((c) => (
                          <td key={c} style={{ padding: 4 }}>{String(row[c] ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
