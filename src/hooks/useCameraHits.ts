import React from 'react';

/**
 * Kamera-Modus: nimmt Treffer aus dem /camera-Fenster entgegen.
 * Unverändert aus KillerGame/Darts501Game hierher verschoben.
 */
export function useCameraHits(active: boolean, handleHit: (hit: any) => void) {
  React.useEffect(() => {
    if (!active) return;

    const handleDartHit = (event: any) => {
      const dartHit = event.detail;
      if (dartHit && dartHit.value) {
        handleHit(dartHit);
      }
    };

    window.addEventListener('dartHit', handleDartHit);

    // Also check localStorage for buffered hits
    const checkStoragedHits = setInterval(() => {
      try {
        const hits = JSON.parse(localStorage.getItem('mobile_hits') || '[]');
        if (hits.length > 0) {
          hits.forEach((hit: any) => {
            if (hit && hit.value) {
              handleHit(hit);
            }
          });
          // Delete processed hits
          localStorage.setItem('mobile_hits', '[]');
        }
      } catch (err) {
        console.error('Error reading hits:', err);
      }
    }, 200);

    return () => {
      window.removeEventListener('dartHit', handleDartHit);
      clearInterval(checkStoragedHits);
    };
  }, [active, handleHit]);
}
