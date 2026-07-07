import { useState, useCallback, useEffect } from 'react';
import { toast } from 'sonner';

export interface Notification {
  id: string;
  message: string;
  timestamp: Date;
  read: boolean;
  lat?: number;
  lon?: number;
}

interface UseNotificationsProps {
  zones: Array<{ name: string; bbox: [number, number, number, number] }>;
}

export const useNotifications = ({ zones }: UseNotificationsProps) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = useCallback((notification: Notification) => {
    setNotifications((prev) => [notification, ...prev]);
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((notif) => ({ ...notif, read: true })));
  }, []);

  const simulateWarning = useCallback(() => {
    const mockVessels = [
      'MV Nusantara Express',
      'KM Baruna Jaya',
      'SS Patriot',
      'KRI Nanggala (Mock)',
      'MT Pioneer',
      'TB Galaxy',
      'SV Ocean Endeavour',
    ];
    const selectedVessel = mockVessels[Math.floor(Math.random() * mockVessels.length)];
    const mmsi = Math.floor(100000000 + Math.random() * 900000000).toString();

    let zoneName = 'Unknown Zone';
    let lat = -2 + (Math.random() * 4 - 2);
    let lon = 118 + (Math.random() * 4 - 2);

    if (zones.length > 0) {
      const randomZone = zones[Math.floor(Math.random() * zones.length)];
      zoneName = randomZone.name;
      if (randomZone.bbox) {
        lon =
          randomZone.bbox[0] +
          Math.random() * (randomZone.bbox[2] - randomZone.bbox[0]);
        lat =
          randomZone.bbox[1] +
          Math.random() * (randomZone.bbox[3] - randomZone.bbox[1]);
      }
    } else {
      const fallbackZones = [
        'Zona Konservasi Raja Ampat',
        'Taman Nasional Bunaken',
        'Wilayah Konservasi Bali Barat',
        'Taman Nasional Komodo',
      ];
      zoneName = fallbackZones[Math.floor(Math.random() * fallbackZones.length)];
    }

    const message = `Ship ${selectedVessel} detected in ${zoneName}`;

    const newNotification: Notification = {
      id: Date.now().toString(),
      message: message,
      timestamp: new Date(),
      read: false,
      lat,
      lon,
    };

    addNotification(newNotification);

    toast.warning(message, {
      description: `MMSI: ${mmsi} | Location: ${zoneName}`,
      duration: 5000,
      action: {
        label: 'View',
        onClick: () => {},
      },
    });
  }, [zones, addNotification]);

  // Expose to window for console testing
  useEffect(() => {
    (window as any).simulateVesselWarning = simulateWarning;
    return () => {
      delete (window as any).simulateVesselWarning;
    };
  }, [simulateWarning]);

  return {
    notifications,
    addNotification,
    markAllAsRead,
    simulateWarning,
  };
};
