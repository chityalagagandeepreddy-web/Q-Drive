import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, File, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { uploadMedia } from '../services/api';

export default function UploadPage({ onAnalysisComplete }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await uploadMedia(file);
      if (onAnalysisComplete) onAnalysisComplete(res);
      if (res.media_type === 'IMAGE') {
        navigate('/analysis/image');
      } else {
        navigate('/analysis/video');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Media Upload Center</h2>
        <p className="text-sm text-slate-400 font-mono mt-1">
          Upload traffic images or videos (JPG, PNG, MP4, AVI) for Computer Vision vehicle detection and tracking.
        </p>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="glass-panel border-2 border-dashed border-dark-border hover:border-cyan-500/50 rounded-2xl p-10 text-center transition cursor-pointer flex flex-col items-center justify-center space-y-4"
      >
        <div className="w-16 h-16 rounded-full bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
          <UploadCloud className="w-8 h-8" />
        </div>

        <div>
          <p className="text-base font-medium text-slate-200">
            Drag and drop your traffic media here, or{' '}
            <label className="text-cyan-400 hover:underline cursor-pointer">
              browse files
              <input
                type="file"
                className="hidden"
                accept="image/*,video/*"
                onChange={handleFileSelect}
              />
            </label>
          </p>
          <p className="text-xs text-slate-500 font-mono mt-1">
            Supported formats: JPG, PNG, MP4, AVI, MOV (Max 100 MB)
          </p>
        </div>

        {file && (
          <div className="flex items-center space-x-3 bg-dark-card border border-dark-border px-4 py-2 rounded-lg text-sm font-mono text-cyan-300">
            <File className="w-4 h-4 text-cyan-400" />
            <span>{file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)</span>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800 text-rose-300 text-sm flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={handleUpload}
          disabled={!file || uploading}
          className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm transition shadow-lg shadow-cyan-500/25 disabled:opacity-50"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Processing Media...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Start Computer Vision Analysis</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
