import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DOCUMENT_JPEG_QUALITY, DOCUMENT_MAX_WIDTH, fitWidth } from '@/lib/image-capture';
import { DOCUMENT_GUIDE, documentCorners } from '../lib/document-frame';

interface LiveDocumentCameraProps {
  onPhoto: (photo: File) => void;
  onError: () => void;
}

const SAMPLE_INTERVAL_MS = 125;
const STABLE_FRAMES = 4;
const PREVIEW_RATIO = 4 / 3;

function previewCrop(video: HTMLVideoElement) {
  const width = Math.min(video.videoWidth, video.videoHeight * PREVIEW_RATIO);
  const height = width / PREVIEW_RATIO;
  return [(video.videoWidth - width) / 2, (video.videoHeight - height) / 2, width, height] as const;
}

export function LiveDocumentCamera({ onPhoto, onError }: LiveDocumentCameraProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [aligned, setAligned] = useState(false);
  const deliverPhoto = useEffectEvent(onPhoto);
  const reportError = useEffectEvent(onError);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let active = true;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const sample = document.createElement('canvas');
    const sampleContext = sample.getContext('2d', { willReadFrequently: true });
    let lastCorners: ReturnType<typeof documentCorners> = null;
    let stable = 0;

    const stop = () => {
      clearInterval(timer);
      stream?.getTracks().forEach(track => track.stop());
      video.srcObject = null;
    };

    const fail = () => {
      stop();
      if (active) reportError();
    };

    const capture = () => {
      clearInterval(timer);
      const crop = previewCrop(video);
      const size = fitWidth(Math.floor(crop[2]), Math.floor(crop[3]), DOCUMENT_MAX_WIDTH);
      const photo = document.createElement('canvas');
      photo.width = size.width;
      photo.height = size.height;
      const context = photo.getContext('2d');
      if (!context) {
        fail();
        return;
      }
      context.drawImage(video, ...crop, 0, 0, size.width, size.height);
      stop();
      photo.toBlob(blob => {
        photo.width = 0;
        photo.height = 0;
        if (!active) return;
        if (blob) deliverPhoto(new File([blob], 'document.jpg', { type: 'image/jpeg' }));
        else reportError();
      }, 'image/jpeg', DOCUMENT_JPEG_QUALITY);
    };

    const start = async () => {
      try {
        if (!sampleContext) throw new Error('Camera frame unavailable');
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (!active) {
          stop();
          return;
        }
        stream.getVideoTracks().forEach(track => track.addEventListener('ended', fail, { once: true }));
        video.srcObject = stream;
        await video.play();
        if (!active) return;
        timer = setInterval(() => {
          if (!video.videoWidth || !video.videoHeight || video.readyState < 2) return;
          const width = 192;
          const height = width / PREVIEW_RATIO;
          if (sample.width !== width || sample.height !== height) {
            sample.width = width;
            sample.height = height;
          }
          sampleContext.drawImage(video, ...previewCrop(video), 0, 0, width, height);
          const corners = documentCorners(sampleContext.getImageData(0, 0, width, height));
          const still = corners && lastCorners && corners.every(({ x, y }, index) =>
            Math.hypot(x - lastCorners![index].x, y - lastCorners![index].y) <= 4);
          stable = corners ? (still ? stable + 1 : 1) : 0;
          lastCorners = corners;
          setAligned(Boolean(corners));
          if (stable >= STABLE_FRAMES) capture();
        }, SAMPLE_INTERVAL_MS);
      } catch {
        fail();
      }
    };
    void start();
    return () => {
      active = false;
      stop();
      sample.width = 0;
      sample.height = 0;
    };
  }, []);

  return (
    <>
      <div className="relative overflow-hidden rounded-lg bg-black">
        <video ref={videoRef} autoPlay muted playsInline className="block aspect-[4/3] w-full object-cover" data-testid="checkin-document-video" />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-md border-2 ${aligned ? 'border-green-400' : 'border-white'}`}
          style={{
            left: `${DOCUMENT_GUIDE.left * 100}%`, right: `${(1 - DOCUMENT_GUIDE.right) * 100}%`,
            top: `${DOCUMENT_GUIDE.top * 100}%`, bottom: `${(1 - DOCUMENT_GUIDE.bottom) * 100}%`,
          }}
        />
      </div>
      <p role="status" className="text-sm">{t(aligned ? 'checkin.scanHoldStill' : 'checkin.scanFraming')}</p>
    </>
  );
}
