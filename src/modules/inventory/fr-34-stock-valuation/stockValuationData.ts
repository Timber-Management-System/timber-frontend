
export type StockBatch = {
  id: string;
  species: string;
  location: string;
  volume: number;
  unitCost: number;
  receivedDate: string;
  sortDate: string;
};

export const stockValuationData: StockBatch[] = [
  {
    id: "BT-1024",
    species: "Teak",
    location: "Main Sawmill",
    volume: 120.5,
    unitCost: 18500,
    receivedDate: "01 Nov 2026",
    sortDate: "2026-11-01",
  },
  {
    id: "BT-1025",
    species: "Mahogany",
    location: "Warehouse A",
    volume: 85,
    unitCost: 16500,
    receivedDate: "08 Nov 2026",
    sortDate: "2026-11-08",
  },
  {
    id: "BT-1026",
    species: "Nedun",
    location: "Main Sawmill",
    volume: 95.5,
    unitCost: 12000,
    receivedDate: "15 Nov 2026",
    sortDate: "2026-11-15",
  },
  {
    id: "BT-1027",
    species: "Teak",
    location: "Warehouse B",
    volume: 75,
    unitCost: 18500,
    receivedDate: "22 Nov 2026",
    sortDate: "2026-11-22",
  },
];

export const formatCurrency = (value: number) =>
  `Rs. ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const totalStockVolume = stockValuationData.reduce(
  (total, batch) => total + batch.volume,
  0
);

export const totalStockValue = stockValuationData.reduce(
  (total, batch) => total + batch.volume * batch.unitCost,
  0
);

export const weightedAverageCost =
  totalStockVolume > 0
    ? totalStockValue / totalStockVolume
    : 0;
