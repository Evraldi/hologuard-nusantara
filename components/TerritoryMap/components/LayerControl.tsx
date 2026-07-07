import { FiLayers } from 'react-icons/fi';

interface LayerControlProps {
  isOpen: boolean;
  showConservationLayer: boolean;
  uploadedFiles: Array<{ name: string; featureCount: number; visible: boolean }>;
  zones: Array<{ name: string; bbox: [number, number, number, number] }>;
  isZoneListCollapsed: boolean;
  onToggle: () => void;
  onToggleConservationLayer: () => void;
  onToggleFileVisibility: (index: number) => void;
  onToggleZoneList: () => void;
  onZoneClick: (bbox: [number, number, number, number]) => void;
  onUploadClick: () => void;
}

export const LayerControl = ({
  isOpen,
  showConservationLayer,
  uploadedFiles,
  zones,
  isZoneListCollapsed,
  onToggle,
  onToggleConservationLayer,
  onToggleFileVisibility,
  onToggleZoneList,
  onZoneClick,
  onUploadClick,
}: LayerControlProps) => {
  return (
    <div className="relative">
      <button
        onClick={onToggle}
        className="p-2 bg-gray-800 bg-opacity-80 rounded-full text-white hover:bg-gray-700 transition-colors"
        title="Layer Control"
      >
        <FiLayers className="w-5 h-5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-gray-800">Layer Control</h3>
            <button
              onClick={onToggle}
              className="text-gray-500 hover:text-gray-700"
            >
              ×
            </button>
          </div>
          <div className="space-y-3">
            {/* Conservation Layer Toggle */}
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="conservation-layer"
                className="text-sm font-medium text-gray-700"
              >
                Zona Inti Konservasi
              </label>
              <div className="relative inline-block w-10 align-middle select-none">
                <input
                  type="checkbox"
                  id="conservation-layer"
                  checked={showConservationLayer}
                  onChange={onToggleConservationLayer}
                  className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer"
                />
                <label
                  htmlFor="conservation-layer"
                  className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer ${
                    showConservationLayer ? 'bg-green-500' : 'bg-gray-300'
                  }`}
                ></label>
              </div>
            </div>

            {/* Uploaded Files Section */}
            {uploadedFiles.length > 0 && (
              <div className="mt-2 border-t border-gray-200 pt-2">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Uploaded Files</h4>
                {uploadedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2 mb-2 p-2 bg-purple-50 rounded"
                  >
                    <span className="text-xs font-bold text-purple-600 min-w-[20px]">
                      {index + 1}.
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-gray-800 truncate">
                        {file.name}
                      </div>
                      <div className="text-xs text-gray-500">{file.featureCount} features</div>
                    </div>
                    <div className="relative inline-block w-8 align-middle select-none flex-shrink-0">
                      <input
                        type="checkbox"
                        id={`file-${index}`}
                        checked={file.visible}
                        onChange={() => onToggleFileVisibility(index)}
                        className="toggle-checkbox absolute block w-5 h-5 rounded-full bg-white border-4 appearance-none cursor-pointer"
                      />
                      <label
                        htmlFor={`file-${index}`}
                        className={`toggle-label block overflow-hidden h-5 rounded-full cursor-pointer ${
                          file.visible ? 'bg-purple-500' : 'bg-gray-300'
                        }`}
                      ></label>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Zone List with Collapsible */}
            {showConservationLayer && zones.length > 0 && (
              <div className="mt-2 border-t border-gray-200 pt-2">
                <div
                  className="flex items-center justify-between mb-2 cursor-pointer hover:bg-gray-50 p-1 rounded"
                  onClick={onToggleZoneList}
                >
                  <h4 className="text-sm font-medium text-gray-700">Daftar Zona Konservasi</h4>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                      {zones.length} zona
                    </span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className={`h-4 w-4 text-gray-600 transition-transform ${
                        isZoneListCollapsed ? '' : 'rotate-180'
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </div>
                </div>
                {!isZoneListCollapsed && (
                  <div className="max-h-60 overflow-y-auto pr-2">
                    {zones.map((zone, index) => (
                      <div
                        key={index}
                        className="group flex items-center gap-2 p-2 hover:bg-gray-50 rounded-md transition-colors cursor-pointer"
                        onClick={() => onZoneClick(zone.bbox)}
                      >
                        <span className="text-xs font-bold text-blue-600 min-w-[24px] flex-shrink-0">
                          {index + 1}.
                        </span>
                        <span className="text-sm text-gray-700 truncate flex-1">
                          {zone.name}
                        </span>
                        <span className="text-xs text-gray-500 group-hover:text-blue-600 flex-shrink-0">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-4 w-4"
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
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                          </svg>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
