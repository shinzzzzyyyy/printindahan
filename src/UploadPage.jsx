import { useState, useRef } from "react";
import { supabase } from "./supabase";
import { jsPDF } from "jspdf";
import "./UploadPage.css";

const ACCEPTED = ".pdf,.jpg,.jpeg,.png,.gif,.webp,.tiff,.bmp";
const IMAGE_TYPES = ["image/jpeg","image/jpg","image/png","image/gif","image/webp","image/tiff","image/bmp"];

async function convertToPDF(file) {
  if (file.type === "application/pdf") return file;
  if (IMAGE_TYPES.includes(file.type)) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const pdf = new jsPDF({
            orientation: img.width > img.height ? "landscape" : "portrait",
            unit: "px",
            format: [img.width, img.height],
          });
          pdf.addImage(e.target.result, "JPEG", 0, 0, img.width, img.height);
          const blob = pdf.output("blob");
          const pdfFile = new File(
            [blob],
            file.name.replace(/\.[^/.]+$/, "") + ".pdf",
            { type: "application/pdf" }
          );
          resolve(pdfFile);
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  return file;
}

export default function UploadPage() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("idle");
  const [dragOver, setDragOver] = useState(false);
  const [converting, setConverting] = useState(false);
  const fileRef = useRef();

  const handleFile = (f) => {
    if (f && f.size > 50 * 1024 * 1024) { alert("File too large. Max size is 50MB."); return; }
    setFile(f);
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleSubmit = async () => {
    if (!name.trim()) return alert("Please enter your name.");
    if (!file) return alert("Please choose a file to upload.");
    setStatus("uploading"); setProgress(10);
    try {
      setConverting(true);
      const finalFile = await convertToPDF(file);
      setConverting(false);
      setProgress(30);
      const fileName = `${Date.now()}_${finalFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: uploadError } = await supabase.storage
        .from("uploads")
        .upload(fileName, finalFile, { cacheControl: "3600", upsert: false });
      if (uploadError) throw uploadError;
      setProgress(70);
      const { data: urlData } = supabase.storage.from("uploads").getPublicUrl(fileName);
      const downloadURL = urlData.publicUrl;
      const { error: dbError } = await supabase.from("orders").insert([{
        name: name.trim(),
        contact: contact.trim(),
        notes: notes.trim(),
        file_name: finalFile.name,
        file_type: finalFile.type,
        file_size: finalFile.size,
        download_url: downloadURL,
        status: "pending",
      }]);
      if (dbError) throw dbError;
      setProgress(100); setStatus("success");
    } catch (err) {
      console.error(err); setConverting(false); setStatus("error");
    }
  };

  const reset = () => {
    setName(""); setContact(""); setNotes(""); setFile(null);
    setProgress(0); setStatus("idle"); setConverting(false);
  };

  const isImage = file && IMAGE_TYPES.includes(file.type);

  if (status === "success") {
    return (
      <div className="page center-page">
        <div className="success-card">
          <div className="success-icon">✓</div>
          <h2>File Received!</h2>
          <p>Thanks, <strong>{name}</strong>! Your file has been sent to Printindahan. We'll get it ready for printing soon.</p>
          <button className="btn-primary" onClick={reset}>Send Another File</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="upload-header">
        <div className="logo-mark">P</div>
        <div>
          <h1 className="brand">PRINTINDAHAN</h1>
          <p className="tagline">Send your file. We print it.</p>
        </div>
      </header>
      <main className="upload-form">
        <div className="form-group">
          <label>Your Name <span className="req">*</span></label>
          <input type="text" placeholder="e.g. Juan dela Cruz" value={name} onChange={(e) => setName(e.target.value)} disabled={status === "uploading"} />
        </div>
        <div className="form-group">
          <label>Contact No. <span className="muted">(optional)</span></label>
          <input type="text" placeholder="e.g. 09xxxxxxxxx" value={contact} onChange={(e) => setContact(e.target.value)} disabled={status === "uploading"} />
        </div>
        <div className="form-group">
          <label>Upload File <span className="req">*</span></label>
          <div
            className={`dropzone ${dragOver ? "drag-over" : ""} ${file ? "has-file" : ""}`}
            onClick={() => fileRef.current.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input ref={fileRef} type="file" accept={ACCEPTED} style={{ display: "none" }} onChange={(e) => handleFile(e.target.files[0])} />
            {file ? (
              <div className="file-info">
                <span className="file-icon">{getFileIcon(file.type)}</span>
                <div className="file-meta">
                  <span className="file-name">{file.name}</span>
                  <span className="file-size">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                  {isImage && <span className="convert-badge">Will be converted to PDF</span>}
                </div>
                <button className="remove-file" onClick={(e) => { e.stopPropagation(); setFile(null); }}>x</button>
              </div>
            ) : (
              <div className="dropzone-hint">
                <span className="upload-arrow">↑</span>
                <p>Tap to choose a file</p>
                <p className="hint-sub">or drag and drop here</p>
                <p className="hint-types">PDF · JPG · PNG · and more · Max 50MB</p>
              </div>
            )}
          </div>
        </div>
        <div className="form-group">
          <label>Print Instructions <span className="muted">(optional)</span></label>
          <textarea placeholder="e.g. A4, colored, 2 copies, short bond..." value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} disabled={status === "uploading"} />
        </div>
        {status === "uploading" && (
          <div className="progress-wrap">
            <div className="progress-bar" style={{ width: `${progress}%` }} />
            <span className="progress-label">{converting ? "Converting to PDF..." : `${progress}%`}</span>
          </div>
        )}
        {status === "error" && <p className="error-msg">Upload failed. Please check your connection and try again.</p>}
        <button className="btn-primary btn-submit" onClick={handleSubmit} disabled={status === "uploading"}>
          {converting ? "Converting to PDF..." : status === "uploading" ? `Uploading... ${progress}%` : "Send to Printindahan →"}
        </button>
      </main>
    </div>
  );
}

function getFileIcon(type) {
  if (type === "application/pdf") return "📄";
  if (type.includes("image")) return "🖼️";
  return "📁";
}