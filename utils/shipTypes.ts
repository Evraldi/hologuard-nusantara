export interface ShipType {
  code: number;
  description: string;
  category?: string;
  details?: string;
}

export const SHIP_TYPES: { [key: number]: ShipType } = {
  0: { code: 0, description: 'Not available (default)' },
  30: { code: 30, description: 'Fishing', category: 'Fishing' },
  31: { code: 31, description: 'Towing' },
  32: { code: 32, description: 'Towing large', details: 'Length exceeds 200m or breadth exceeds 25m' },
  33: { code: 33, description: 'Dredging or underwater ops' },
  34: { code: 34, description: 'Diving ops' },
  35: { code: 35, description: 'Military ops' },
  36: { code: 36, description: 'Sailing' },
  37: { code: 37, description: 'Pleasure Craft' },
  50: { code: 50, description: 'Pilot Vessel' },
  51: { code: 51, description: 'Search and Rescue vessel' },
  52: { code: 52, description: 'Tug' },
  53: { code: 53, description: 'Port Tender' },
  54: { code: 54, description: 'Anti-pollution equipment' },
  55: { code: 55, description: 'Law Enforcement' },
  58: { code: 58, description: 'Medical Transport' },
  59: { code: 59, description: 'Noncombatant ship' },
  
  // Passenger ships (60-69)
  60: { code: 60, description: 'Passenger', category: 'Passenger' },
  61: { code: 61, description: 'Passenger', category: 'Passenger' },
  62: { code: 62, description: 'Passenger', category: 'Passenger' },
  63: { code: 63, description: 'Passenger', category: 'Passenger' },
  64: { code: 64, description: 'Passenger', category: 'Passenger' },
  
  // Cargo ships (70-79)
  70: { code: 70, description: 'Cargo', category: 'Cargo' },
  71: { code: 71, description: 'Cargo', category: 'Cargo' },
  72: { code: 72, description: 'Cargo', category: 'Cargo' },
  73: { code: 73, description: 'Cargo', category: 'Cargo' },
  74: { code: 74, description: 'Cargo', category: 'Cargo' },
  
  // Tankers (80-89)
  80: { code: 80, description: 'Tanker', category: 'Tanker' },
  81: { code: 81, description: 'Tanker', category: 'Tanker' },
  82: { code: 82, description: 'Tanker', category: 'Tanker' },
  83: { code: 83, description: 'Tanker', category: 'Tanker' },
  84: { code: 84, description: 'Tanker', category: 'Tanker' },
  
  // Other types (90-99)
  90: { code: 90, description: 'Other Type' },
  91: { code: 91, description: 'Other Type' },
  92: { code: 92, description: 'Other Type' },
  93: { code: 93, description: 'Other Type' },
  94: { code: 94, description: 'Other Type' },
  99: { code: 99, description: 'Other Type', details: 'No additional information' },
};

export const getShipTypeInfo = (typeCode: number): ShipType => {
  // Handle WIG (Wing in Ground) types
  if (typeCode >= 20 && typeCode <= 29) {
    return {
      code: typeCode,
      description: 'Wing in ground (WIG)',
      category: 'WIG'
    };
  }

  // Handle High Speed Craft (40-49)
  if (typeCode >= 40 && typeCode <= 49) {
    return {
      code: typeCode,
      description: 'High speed craft (HSC)',
      category: 'HSC'
    };
  }

  // Return the ship type if found, otherwise return unknown
  return SHIP_TYPES[typeCode] || {
    code: typeCode,
    description: `Unknown ship type (${typeCode})`
  };
};

export const getShipTypeDescription = (typeCode: number): string => {
  return getShipTypeInfo(typeCode).description;
};

// Removed isHazardousShip function as hazard levels are no longer tracked
