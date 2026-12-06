/** Mock registered storage locations (FR-29 demo data – replaced by the backend later). */
import type { StockLocation } from '../types';

export const MOCK_LOCATIONS: StockLocation[] = [
  { id: 'yard-a-zone-1', name: 'Yard A · Zone 1', kind: 'YARD' },
  { id: 'yard-a-zone-2', name: 'Yard A · Zone 2', kind: 'YARD' },
  { id: 'yard-b-zone-1', name: 'Yard B · Zone 1', kind: 'YARD' },
  { id: 'yard-b-zone-2', name: 'Yard B · Zone 2', kind: 'YARD' },
  { id: 'sawmill-bay-1', name: 'Sawmill · Bay 1', kind: 'SAWMILL' },
  { id: 'sawmill-bay-3', name: 'Sawmill · Bay 3', kind: 'SAWMILL' },
  { id: 'kiln-unit-1', name: 'Kiln · Unit 1', kind: 'KILN' },
  { id: 'kiln-unit-2', name: 'Kiln · Unit 2', kind: 'KILN' },
  { id: 'rack-a-03', name: 'Rack A-03', kind: 'RACK' },
  { id: 'rack-b-12', name: 'Rack B-12', kind: 'RACK' },
  { id: 'rack-c-04', name: 'Rack C-04', kind: 'RACK' },
  { id: 'rack-d-07', name: 'Rack D-07', kind: 'RACK' },
];
