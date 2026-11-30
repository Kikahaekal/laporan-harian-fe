import { useState, useEffect, useCallback } from "react";
import { useJsApiLoader, GoogleMap, Marker } from "@react-google-maps/api";
import { Loader2, X, AlertCircle } from "lucide-react";

const DEFAULT_CENTER = { lat: 0.918, lng: 104.51 };
const MAP_CONTAINER_STYLE = { width: "100%", height: "400px" };

export interface MapPickerProps {
  open: boolean;
  onClose: () => void;
  initialLat?: number;
  initialLng?: number;
  onConfirm: (lat: number, lng: number) => void;
}

function hasValidInitialCoords(lat?: number, lng?: number): boolean {
  if (lat === undefined || lng === undefined) return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return !(Math.abs(lat) < 1e-7 && Math.abs(lng) < 1e-7);
}

/**
 * Dialog pemilih titik koordinat outlet berbasis Google Maps.
 * Jika dibuka tanpa koordinat awal yang valid, user harus mengklik/menggeser
 * marker dulu agar titik default wilayah tidak tersimpan secara tidak sengaja.
 */
export default function MapPicker({
  open,
  onClose,
  initialLat,
  initialLng,
  onConfirm,
}: MapPickerProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) ?? "";

  const [position, setPosition] = useState<{ lat: number; lng: number }>(() => ({
    lat: hasValidInitialCoords(initialLat, initialLng) ? initialLat! : DEFAULT_CENTER.lat,
    lng: hasValidInitialCoords(initialLat, initialLng) ? initialLng! : DEFAULT_CENTER.lng,
  }));
  const [hasPicked, setHasPicked] = useState<boolean>(() =>
    hasValidInitialCoords(initialLat, initialLng)
  );
  const [pickWarning, setPickWarning] = useState<string>("");

  const { isLoaded, loadError } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: apiKey,
  });

  useEffect(() => {
    if (open) {
      const valid = hasValidInitialCoords(initialLat, initialLng);
      setPosition({
        lat: valid ? initialLat! : DEFAULT_CENTER.lat,
        lng: valid ? initialLng! : DEFAULT_CENTER.lng,
      });
      setHasPicked(valid);
      setPickWarning("");
    }
  }, [open, initialLat, initialLng]);

  const updatePickedPosition = useCallback((lat: number, lng: number) => {
    setPosition({ lat, lng });
    setHasPicked(true);
    setPickWarning("");
  }, []);

  const handleMapClick = useCallback(
    (e: google.maps.MapMouseEvent) => {
      const latLng = e.latLng;
      if (latLng) {
        updatePickedPosition(latLng.lat(), latLng.lng());
      }
    },
    [updatePickedPosition]
  );

  const handleMarkerDragEnd = useCallback(
    (e: google.maps.MapMouseEvent) => {
      const latLng = e.latLng;
      if (latLng) {
        updatePickedPosition(latLng.lat(), latLng.lng());
      }
    },
    [updatePickedPosition]
  );

  const handleConfirm = () => {
    if (!hasPicked) {
      setPickWarning("Klik di peta atau geser pin ke lokasi outlet terlebih dahulu.");
      return;
    }
    onConfirm(position.lat, position.lng);
    onClose();
  };

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-[100]" onClick={onClose} />
      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg pointer-events-auto flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="font-bold text-gray-900 text-lg">Pilih Lokasi di Peta</h3>
            <button onClick={onClose} className="text-gray-400 hover:bg-gray-100 hover:text-gray-600 rounded-full p-1.5 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="p-5 space-y-3">
            {!apiKey ? (
              <p className="text-gray-500 text-sm">
                API key peta belum diatur (<code className="bg-gray-100 px-1 rounded">VITE_GOOGLE_MAPS_API_KEY</code>). Anda tetap dapat mengisi Latitude &amp; Longitude langsung pada form.
              </p>
            ) : loadError ? (
              <p className="text-red-500 text-sm">Gagal memuat peta. Periksa API key atau isi koordinat secara manual di form.</p>
            ) : (
              <div className="w-full h-[400px] bg-gray-100 rounded-xl overflow-hidden border border-gray-200">
                {!isLoaded ? (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                  </div>
                ) : (
                  <GoogleMap
                    mapContainerStyle={MAP_CONTAINER_STYLE}
                    center={position}
                    zoom={15}
                    onClick={handleMapClick}
                    options={{ disableDefaultUI: false }}
                  >
                    <Marker
                      position={position}
                      draggable
                      onDragEnd={handleMarkerDragEnd}
                    />
                  </GoogleMap>
                )}
              </div>
            )}
            
            {isLoaded && !loadError && apiKey && (
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Klik di peta atau geser marker untuk mengatur lokasi.</span>
                <span className="font-mono text-gray-700">
                  {position.lat.toFixed(7)}, {position.lng.toFixed(7)}
                </span>
              </div>
            )}

            {pickWarning && (
              <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{pickWarning}</span>
              </div>
            )}
          </div>
          
          <div className="px-5 py-4 border-t border-gray-100 flex justify-end gap-2 bg-gray-50/50 rounded-b-2xl">
            <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg">
              Batal
            </button>
            <button 
              onClick={handleConfirm} 
              disabled={!isLoaded || !!loadError || !apiKey}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 transition-colors"
            >
              Gunakan lokasi ini
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
