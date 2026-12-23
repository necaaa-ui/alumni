import React, { useCallback, useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import "./WebinarCertificate.css";
import alumniPresidentSignature from "../../assets/Alumni-President-removebg-preview.png";
import principalSignature from "../../assets/principal-removebg-preview.png";
import necLogo from "../../assets/Nec-Logo-college.png";
import necalumni from "../../assets/Nec-alumni-association-removebg-preview.png";
import webinarBackground from "../../assets/webinarcertificategreen.jpg";

const waitForCertificateImages = async (element) => {
  const images = Array.from(element.querySelectorAll('img'));
  await Promise.all(images.map((image) => {
    if (image.complete) {
      return image.naturalWidth > 0
        ? Promise.resolve()
        : Promise.reject(new Error('A certificate image could not be loaded.'));
    }

    return new Promise((resolve, reject) => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', () => {
        reject(new Error('A certificate image could not be loaded.'));
      }, { once: true });
    });
  }));
};

const WebinarCertificate = ({ name = "John Doe", programTitle = "Introduction to React", date = "2023-10-01", autoDownload = false }) => {
  const certRef = useRef();
  const downloadInProgress = useRef(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const downloadPDF = useCallback(async () => {
    if (downloadInProgress.current) return;
    const input = certRef.current;
    if (!input) {
      setDownloadError('The certificate is not ready yet. Please try again.');
      return;
    }

    downloadInProgress.current = true;
    setIsDownloading(true);
    setDownloadError('');

    try {
      await waitForCertificateImages(input);
      if (document.fonts?.ready) await document.fonts.ready;
      let canvas;
      try {
        canvas = await html2canvas(input, {
          scale: 2,
          useCORS: true,
          allowTaint: false,
          imageTimeout: 15000,
          backgroundColor: '#ffffff',
          logging: false,
          removeContainer: true
        });
      } catch (error) {
        canvas = await html2canvas(input, {
          scale: 1,
          useCORS: true,
          allowTaint: false,
          imageTimeout: 15000,
          backgroundColor: '#ffffff',
          logging: false,
          removeContainer: true
        });
      }
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("landscape", "pt", "a4");
      pdf.addImage(
        imgData,
        "PNG",
        0,
        0,
        pdf.internal.pageSize.getWidth(),
        pdf.internal.pageSize.getHeight()
      );
      const safeName = String(name || 'Certificate')
        .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_')
        .trim() || 'Certificate';
      await pdf.save(`${safeName}_Certificate.pdf`, { returnPromise: true });
    } catch (error) {
      console.error('Certificate PDF generation failed:', error);
      setDownloadError('Unable to generate the certificate PDF. Please try again.');
    } finally {
      downloadInProgress.current = false;
      setIsDownloading(false);
    }
  }, [name]);

  useEffect(() => {
    if (autoDownload) {
      void downloadPDF();
    }
  }, [autoDownload, downloadPDF]);

  return (
    <div className="certificate-wrapper">
      {/* Certificate Area */}
      <div ref={certRef} className="certificate-container">
        {/* Background Image */}
        <img
          src={webinarBackground}
          alt="Certificate Background"
          className="certificate-background"
        />

        {/* Header with Logo */}
<div className="certificate-header"> 
  <div className="college-info">

    <img src={necLogo} alt="Left Logo" className="left-logo" />

    <div className="college-text">
      <h2 className="college-name">NATIONAL ENGINEERING COLLEGE</h2>
      <p className="college-address">K.R. Nagar, Kovilpatti - 628 503</p>
    </div>

    <img src={necalumni} alt="Right Logo" className="right-logo" />

  </div>
</div>



        <h1 className="title">CERTIFICATE OF PARTICIPATION</h1>
        <p className="text">This is to certify that</p>

        <h2 className="name-field">{name}</h2>

        <p className="text">
          in recognition of their active participation in the
Webinar program entitled
        </p>

        <h3 className="program">{programTitle}</h3>

        <p className="text"> on  <strong>{date}</strong></p>
        <p className="text"> organized by
NEC Alumni Association.</p>
        {/* Signatures */}
        <div className="signatures">
          <div className="signature-item">
            <img src={alumniPresidentSignature} alt="Alumni President Signature" className="signature-image" />
            <p className="signature-label">Alumni President</p>
          </div>
          <div className="signature-item">
            <img src={principalSignature} alt="Principal Signature" className="signature-image" />
            <p className="signature-label">Principal</p>
          </div>
        </div>
      </div>

      {/* Button */}
      {downloadError && <p role="alert">{downloadError}</p>}
      <button
        type="button"
        className="download-btn"
        onClick={downloadPDF}
        disabled={isDownloading}
      >
        {isDownloading ? 'Generating PDF…' : 'Download Certificate'}
      </button>
    </div>
  );
};

export default WebinarCertificate;
