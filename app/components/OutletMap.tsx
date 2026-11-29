import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { type OutletData } from "../pages/data/constant";
import { useEffect } from "react";

// Fix Leaflet's default icon issue with webpack/vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// Koordinat valid: terisi, numerik, dalam rentang, dan bukan titik (0, 0).
// Selaras dengan OutletRequest backend. Perlu cek null/"" eksplisit karena Number(null) dan Number("") bernilai 0,
// dan string "0.0000000" bernilai truthy di JavaScript.
export function hasValidCoords(o: OutletData): boolean {
  const rawLat: unknown = o.coor_latitude;
  const rawLng: unknown = o.coor_longitude;
  if (rawLat === null || rawLat === undefined || rawLat === "") return false;
  if (rawLng === null || rawLng === undefined || rawLng === "") return false;
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (Math.abs(lat) < 1e-7 && Math.abs(lng) < 1e-7) return false;
  return true;
}

function MapUpdater({ outlets }: { outlets: OutletData[] }) {
  const map = useMap();
  useEffect(() => {
    const validOutlets = outlets.filter(hasValidCoords);
    if (validOutlets.length > 0) {
      const bounds = L.latLngBounds(
        validOutlets.map((o) => [Number(o.coor_latitude), Number(o.coor_longitude)])
      );
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [outlets, map]);
  return null;
}

export function OutletMap({ outlets }: { outlets: OutletData[] }) {
  // Center map on the average coordinates or a default center (e.g., Jakarta / specific city)
  const validOutlets = outlets.filter(hasValidCoords);
  
  const centerLat = validOutlets.length > 0 
    ? validOutlets.reduce((sum, o) => sum + Number(o.coor_latitude), 0) / validOutlets.length 
    : 0.918; // Default Kepulauan Riau
  const centerLng = validOutlets.length > 0 
    ? validOutlets.reduce((sum, o) => sum + Number(o.coor_longitude), 0) / validOutlets.length 
    : 104.51;

  return (
    <div className="w-full h-[500px] rounded-2xl overflow-hidden border border-gray-200 shadow-sm relative z-0">
      <MapContainer 
        center={[centerLat, centerLng]} 
        zoom={12} 
        scrollWheelZoom={false} 
        style={{ width: "100%", height: "100%", zIndex: 0 }}
      >
        <MapUpdater outlets={outlets} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {validOutlets.map((outlet) => (
          <Marker 
            key={outlet.id} 
            position={[Number(outlet.coor_latitude), Number(outlet.coor_longitude)]}
          >
            <Popup>
              <div className="font-sans">
                <h3 className="font-bold text-gray-900">{outlet.name}</h3>
                <p className="text-sm text-gray-600 mb-1">{outlet.address}</p>
                <div className="text-xs text-gray-500">
                  <span className="font-semibold">Jadwal:</span> {outlet.visit_day}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
