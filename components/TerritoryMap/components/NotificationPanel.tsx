import { MutableRefObject } from 'react';
import mapboxgl from 'mapbox-gl';
import { FiBell } from 'react-icons/fi';
import { Notification } from '../hooks';

interface NotificationPanelProps {
  isOpen: boolean;
  notifications: Notification[];
  mapRef: MutableRefObject<mapboxgl.Map | null>;
  onToggle: () => void;
  onMarkAllRead: () => void;
}

export const NotificationPanel = ({
  isOpen,
  notifications,
  mapRef,
  onToggle,
  onMarkAllRead,
}: NotificationPanelProps) => {
  const handleNotificationClick = (notification: Notification) => {
    if (
      mapRef.current &&
      notification.lat !== undefined &&
      notification.lon !== undefined
    ) {
      mapRef.current.flyTo({
        center: [notification.lon, notification.lat],
        zoom: 12,
        essential: true,
        duration: 2000,
      });
      onToggle();
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => {
          onToggle();
          if (!isOpen) {
            onMarkAllRead();
          }
        }}
        className="p-2 bg-gray-800 bg-opacity-80 rounded-full text-white hover:bg-gray-700 transition-colors relative"
        title="Notifications"
      >
        <FiBell className="w-5 h-5" />
        {notifications.some((n) => !n.read) && (
          <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full"></span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-gray-800 rounded-lg shadow-lg border border-gray-700 overflow-hidden">
          <div className="p-3 border-b border-gray-700 bg-gray-900">
            <h3 className="font-semibold text-white">Notifications</h3>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length > 0 ? (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-3 border-b border-gray-700 hover:bg-gray-700 transition-colors cursor-pointer ${
                    !notification.read ? 'bg-blue-900 bg-opacity-30' : ''
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex items-start gap-2">
                    <div className="mt-1">
                      {notification.lat !== undefined ? (
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      ) : (
                        <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-200">{notification.message}</p>
                      <div className="flex justify-between items-center mt-1">
                        <p className="text-[10px] text-gray-400">
                          {new Date(notification.timestamp).toLocaleTimeString()}
                        </p>
                        {notification.lat !== undefined && (
                          <span className="text-[10px] text-blue-400 font-medium flex items-center gap-1">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3 w-3"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                              />
                            </svg>
                            Fly to location
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-gray-400 text-sm">
                No new notifications
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
