import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, RotateCcw, X } from 'lucide-react';

export function CameraCaptureModal({ onCapture, onClose, lang = 'en' }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const hasCameraApi =
    typeof navigator !== 'undefined' && Boolean(navigator?.mediaDevices?.getUserMedia);

  const [facingMode, setFacingMode] = useState('user');
  const [capturedDataUrl, setCapturedDataUrl] = useState('');
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [streamReady, setStreamReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };

    if (!hasCameraApi || capturedDataUrl) {
      stopStream();
      return () => stopStream();
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode, width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraError('');
        setStreamReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setStreamReady(false);
          setCameraError(
            err?.name === 'NotAllowedError'
              ? lang === 'kn'
                ? 'ಕ್ಯಾಮೆರಾ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಅನುಮತಿಸಿ ಅಥವಾ Upload Photo ಬಳಸಿ.'
                : 'Camera permission was denied. Please allow camera access or use Upload Photo.'
              : lang === 'kn'
                ? 'ಕ್ಯಾಮೆರಾ ಪ್ರಾರಂಭಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು Upload Photo ಬಳಸಿ.'
                : 'Could not start camera. Please check your device or use Upload Photo.'
          );
        }
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facingMode, capturedDataUrl, hasCameraApi, lang]);

  const effectiveError = !hasCameraApi
    ? lang === 'kn'
      ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು Upload Photo ಬಳಸಿ.'
      : 'Camera access is not supported in this browser. Please use Upload Photo.'
    : cameraError;

  const handleTakeSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedDataUrl(dataUrl);
    canvas.toBlob(
      (blob) => {
        if (blob) setCapturedBlob(blob);
      },
      'image/jpeg',
      0.9
    );
  };

  const handleConfirm = () => {
    if (!capturedBlob) return;
    const file = new File([capturedBlob], `applicant-photo-${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });
    onCapture(file, capturedDataUrl);
  };

  return (
    <div className="modal-backdrop detail-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card camera-modal-card">
        <div className="reg-modal-header">
          <div>
            <span className="reg-step-pill">
              {lang === 'kn' ? 'ಕ್ಯಾಮೆರಾ' : 'Live Camera'}
            </span>
            <h3>{lang === 'kn' ? 'ಭಾವಚಿತ್ರ ತೆಗೆಯಿರಿ' : 'Capture Applicant Photo'}</h3>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close camera"
          >
            <X size={20} />
          </button>
        </div>

        {effectiveError ? (
          <div className="form-alert-error">{effectiveError}</div>
        ) : (
          <div className="camera-stage-wrap">
            {!capturedDataUrl ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="camera-video-frame"
              />
            ) : (
              <img
                src={capturedDataUrl}
                alt="Captured preview"
                className="camera-video-frame"
              />
            )}
            {!streamReady && !capturedDataUrl && (
              <p className="muted-hint" style={{ textAlign: 'center' }}>
                {lang === 'kn' ? 'ಕ್ಯಾಮೆರಾ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ...' : 'Starting camera...'}
              </p>
            )}
          </div>
        )}

        <div className="reg-modal-footer" style={{ justifyContent: 'space-between' }}>
          {!capturedDataUrl ? (
            <>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setStreamReady(false);
                  setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'));
                }}
                disabled={Boolean(effectiveError)}
              >
                <RefreshCw size={14} />{' '}
                {lang === 'kn' ? 'ಕ್ಯಾಮೆರಾ ಬದಲಿಸಿ' : 'Switch Camera'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleTakeSnapshot}
                disabled={!streamReady || Boolean(effectiveError)}
              >
                <Camera size={16} />{' '}
                {lang === 'kn' ? 'ಫೋಟೋ ಕ್ಲಿಕ್ ಮಾಡಿ' : 'Take Photo'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setStreamReady(false);
                  setCapturedDataUrl('');
                  setCapturedBlob(null);
                }}
              >
                <RotateCcw size={14} /> {lang === 'kn' ? 'ಮತ್ತೆ ತೆಗೆಯಿರಿ' : 'Retake'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirm}
              >
                <Check size={16} /> {lang === 'kn' ? 'ಈ ಫೋಟೋ ಬಳಸಿ' : 'Use Photo'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
