import type {
  CustomerAccountDetail,
  CustomerStatementData,
  ProductSalesRow,
  ReceivablesAgeingBucket,
  SalesOverviewKpis,
  SalesReportFilters,
  SalesTrendPoint,
  TopCustomer,
  UnpaidInvoiceRow,
  ViewState,
} from '../types/salesReport.types';

export const MOCK_SALES_KPIS: SalesOverviewKpis = {
  totalSalesFormatted: 'Rs. 4.2M',
  totalSalesRaw: 4200000,
  quantitySoldM3: 310.0,
  outstandingFormatted: 'Rs. 1.8M',
  outstandingRaw: 1800000,
  overdueFormatted: 'Rs. 0.6M',
  overdueRaw: 600000,
};

export const MOCK_TOP_CUSTOMERS: TopCustomer[] = [
  { id: 'CUS-0045', customerCode: 'CUS-2026-0045', name: 'A. Perera Timber', salesAmount: 1200000, salesFormatted: '1,200,000', volumeM3: 90.0, sharePct: 28.6 },
  { id: 'CUS-0046', customerCode: 'CUS-2026-0046', name: 'Lanka Builders', salesAmount: 980000, salesFormatted: '980,000', volumeM3: 72.0, sharePct: 23.3 },
  { id: 'CUS-0047', customerCode: 'CUS-2026-0047', name: 'Nimal Furniture', salesAmount: 760000, salesFormatted: '760,000', volumeM3: 55.0, sharePct: 18.1 },
  { id: 'CUS-0048', customerCode: 'CUS-2026-0048', name: 'Silva Constructions', salesAmount: 540000, salesFormatted: '540,000', volumeM3: 40.0, sharePct: 12.9 },
];

export const MOCK_TREND_DAILY: SalesTrendPoint[] = [
  { label: '07 Nov', salesValue: 180000, volumeM3: 14.0 },
  { label: '08 Nov', salesValue: 240000, volumeM3: 18.0 },
  { label: '09 Nov', salesValue: 310000, volumeM3: 22.0 },
  { label: '10 Nov', salesValue: 290000, volumeM3: 20.0 },
  { label: '11 Nov', salesValue: 420000, volumeM3: 31.0 },
  { label: '12 Nov', salesValue: 380000, volumeM3: 28.0 },
  { label: '13 Nov', salesValue: 510000, volumeM3: 38.0 },
];

export const MOCK_TREND_YEARLY: SalesTrendPoint[] = [
  { label: '2023', salesValue: 28500000, volumeM3: 2100.0 },
  { label: '2024', salesValue: 34200000, volumeM3: 2540.0 },
  { label: '2025', salesValue: 41800000, volumeM3: 3080.0 },
  { label: '2026', salesValue: 48500000, volumeM3: 3620.0 },
];

export const MOCK_TREND_MONTHLY: SalesTrendPoint[] = [
  { label: 'Jan', salesValue: 280000, volumeM3: 22.0 },
  { label: 'Feb', salesValue: 310000, volumeM3: 25.0 },
  { label: 'Mar', salesValue: 340000, volumeM3: 28.0 },
  { label: 'Apr', salesValue: 290000, volumeM3: 21.0 },
  { label: 'May', salesValue: 360000, volumeM3: 30.0 },
  { label: 'Jun', salesValue: 410000, volumeM3: 34.0 },
  { label: 'Jul', salesValue: 390000, volumeM3: 31.0 },
  { label: 'Aug', salesValue: 440000, volumeM3: 36.0 },
  { label: 'Sep', salesValue: 470000, volumeM3: 38.0 },
  { label: 'Oct', salesValue: 520000, volumeM3: 42.0 },
  { label: 'Nov', salesValue: 4200000, volumeM3: 310.0 },
];

export const MOCK_PRODUCT_SALES: ProductSalesRow[] = [
  { id: 'PROD-01', productName: 'Teak Dining Chair', category: 'Chairs', species: 'Teak', grade: 'A', size: '450×450×950', quantityM3: 120.0, salesAmount: 1800000, avgPricePerM3: 15000, shareOfSalesPct: 42.9 },
  { id: 'PROD-02', productName: 'Teak Dining Table', category: 'Furniture', species: 'Teak', grade: 'B', size: '1800×900×750', quantityM3: 70.0, salesAmount: 840000, avgPricePerM3: 12000, shareOfSalesPct: 20.0 },
  { id: 'PROD-03', productName: 'Mahogany Executive Desk', category: 'Furniture', species: 'Mahogany', grade: 'A', size: '1500×750×750', quantityM3: 60.0, salesAmount: 960000, avgPricePerM3: 16000, shareOfSalesPct: 22.9 },
  { id: 'PROD-04', productName: 'Mahogany Coffee Table', category: 'Furniture', species: 'Mahogany', grade: 'B', size: '1200×600×450', quantityM3: 40.0, salesAmount: 400000, avgPricePerM3: 10000, shareOfSalesPct: 9.5 },
  { id: 'PROD-05', productName: 'Jak Wooden Bench', category: 'Furniture', species: 'Jak', grade: 'B', size: '1500×400×450', quantityM3: 20.0, salesAmount: 200000, avgPricePerM3: 10000, shareOfSalesPct: 4.7 },
];

export const MOCK_AGEING_BUCKETS: ReceivablesAgeingBucket[] = [
  { id: 'not-yet-due', title: 'Not yet due', amount: 1200000, amountFormatted: '1,200,000', invoiceCount: 15, pctOfTotal: 66.7, tone: 'normal' },
  { id: '1-30', title: '1–30 days', amount: 340000, amountFormatted: '340,000', invoiceCount: 5, pctOfTotal: 18.9, tone: 'normal' },
  { id: '31-60', title: '31–60 days', amount: 150000, amountFormatted: '150,000', invoiceCount: 2, pctOfTotal: 8.3, tone: 'warn' },
  { id: '61-90', title: '61–90 days', amount: 70000, amountFormatted: '70,000', invoiceCount: 1, pctOfTotal: 3.9, tone: 'warn' },
  { id: '90-plus', title: '90+ days', amount: 40000, amountFormatted: '40,000', invoiceCount: 1, pctOfTotal: 2.2, tone: 'crit' },
];

export const MOCK_INVOICES: UnpaidInvoiceRow[] = [
  // Page 1 (Totals: Invoiced 1,045,000 | Paid 280,000 | Balance 765,000)
  {
    id: 'INV-ROW-1',
    customerName: 'A. Perera Timber',
    customerCode: 'CUS-2026-0045',
    invoiceNo: 'INV-2026-0214',
    invoiceDate: '02 Oct 2026',
    dueDate: '01 Nov 2026',
    amount: 250000,
    paid: 100000,
    balance: 150000,
    daysOverdue: 12,
    status: 'Overdue',
  },
  {
    id: 'INV-ROW-2',
    customerName: 'Nimal Furniture',
    customerCode: 'CUS-2026-0047',
    invoiceNo: 'INV-2026-0221',
    invoiceDate: '10 Oct 2026',
    dueDate: '09 Nov 2026',
    amount: 180000,
    paid: 0,
    balance: 180000,
    daysOverdue: 4,
    status: 'Overdue',
  },
  {
    id: 'INV-ROW-3',
    customerName: 'Lanka Builders',
    customerCode: 'CUS-2026-0046',
    invoiceNo: 'INV-2026-0230',
    invoiceDate: '28 Oct 2026',
    dueDate: '27 Nov 2026',
    amount: 320000,
    paid: 120000,
    balance: 200000,
    daysOverdue: null,
    status: 'Partly paid',
  },
  {
    id: 'INV-ROW-4',
    customerName: 'Silva Constructions',
    customerCode: 'CUS-2026-0048',
    invoiceNo: 'INV-2026-0236',
    invoiceDate: '05 Nov 2026',
    dueDate: '05 Dec 2026',
    amount: 95000,
    paid: 0,
    balance: 95000,
    daysOverdue: null,
    status: 'Unpaid',
  },
  {
    id: 'INV-ROW-5',
    customerName: 'R. Fernando',
    customerCode: 'CUS-2026-0049',
    invoiceNo: 'INV-2026-0238',
    invoiceDate: '06 Nov 2026',
    dueDate: '08 Dec 2026',
    amount: 60000,
    paid: 60000,
    balance: 0,
    daysOverdue: null,
    status: 'Paid',
  },
  {
    id: 'INV-ROW-6',
    customerName: 'Hemal Traders',
    customerCode: 'CUS-2026-0050',
    invoiceNo: 'INV-2026-0240',
    invoiceDate: '08 Nov 2026',
    dueDate: '08 Dec 2026',
    amount: 140000,
    paid: 0,
    balance: 140000,
    daysOverdue: null,
    status: 'Unpaid',
  },
  // Page 2 (Totals: Invoiced 1,330,000 | Paid 485,000 | Balance 845,000)
  {
    id: 'INV-ROW-7',
    customerName: 'Jayawardena Hardware',
    customerCode: 'CUS-2026-0051',
    invoiceNo: 'INV-2026-0242',
    invoiceDate: '12 Oct 2026',
    dueDate: '11 Nov 2026',
    amount: 210000,
    paid: 50000,
    balance: 160000,
    daysOverdue: 2,
    status: 'Overdue',
  },
  {
    id: 'INV-ROW-8',
    customerName: 'Kandy Timber Mills',
    customerCode: 'CUS-2026-0052',
    invoiceNo: 'INV-2026-0245',
    invoiceDate: '15 Oct 2026',
    dueDate: '14 Nov 2026',
    amount: 175000,
    paid: 0,
    balance: 175000,
    daysOverdue: null,
    status: 'Unpaid',
  },
  {
    id: 'INV-ROW-9',
    customerName: 'Southern Woods',
    customerCode: 'CUS-2026-0053',
    invoiceNo: 'INV-2026-0248',
    invoiceDate: '20 Oct 2026',
    dueDate: '19 Nov 2026',
    amount: 310000,
    paid: 150000,
    balance: 160000,
    daysOverdue: null,
    status: 'Partly paid',
  },
  {
    id: 'INV-ROW-10',
    customerName: 'Kelani Enterprises',
    customerCode: 'CUS-2026-0054',
    invoiceNo: 'INV-2026-0251',
    invoiceDate: '24 Oct 2026',
    dueDate: '23 Nov 2026',
    amount: 85000,
    paid: 85000,
    balance: 0,
    daysOverdue: null,
    status: 'Paid',
  },
  {
    id: 'INV-ROW-11',
    customerName: 'City Furniture Mart',
    customerCode: 'CUS-2026-0055',
    invoiceNo: 'INV-2026-0255',
    invoiceDate: '01 Nov 2026',
    dueDate: '01 Dec 2026',
    amount: 420000,
    paid: 200000,
    balance: 220000,
    daysOverdue: null,
    status: 'Partly paid',
  },
  {
    id: 'INV-ROW-12',
    customerName: 'Moratuwa Sawmills',
    customerCode: 'CUS-2026-0056',
    invoiceNo: 'INV-2026-0258',
    invoiceDate: '03 Nov 2026',
    dueDate: '03 Dec 2026',
    amount: 130000,
    paid: 0,
    balance: 130000,
    daysOverdue: null,
    status: 'Unpaid',
  },
  // Page 3 (Totals: Invoiced 1,280,000 | Paid 375,000 | Balance 905,000)
  {
    id: 'INV-ROW-13',
    customerName: 'Apex Construction',
    customerCode: 'CUS-2026-0057',
    invoiceNo: 'INV-2026-0260',
    invoiceDate: '18 Oct 2026',
    dueDate: '17 Nov 2026',
    amount: 280000,
    paid: 80000,
    balance: 200000,
    daysOverdue: null,
    status: 'Partly paid',
  },
  {
    id: 'INV-ROW-14',
    customerName: 'Modern Living Interiors',
    customerCode: 'CUS-2026-0058',
    invoiceNo: 'INV-2026-0263',
    invoiceDate: '22 Oct 2026',
    dueDate: '21 Nov 2026',
    amount: 195000,
    paid: 0,
    balance: 195000,
    daysOverdue: null,
    status: 'Unpaid',
  },
  {
    id: 'INV-ROW-15',
    customerName: 'Ruhunu Timber Mart',
    customerCode: 'CUS-2026-0059',
    invoiceNo: 'INV-2026-0267',
    invoiceDate: '26 Oct 2026',
    dueDate: '25 Nov 2026',
    amount: 150000,
    paid: 150000,
    balance: 0,
    daysOverdue: null,
    status: 'Paid',
  },
  {
    id: 'INV-ROW-16',
    customerName: 'Colombo Woodcraft',
    customerCode: 'CUS-2026-0060',
    invoiceNo: 'INV-2026-0270',
    invoiceDate: '29 Oct 2026',
    dueDate: '28 Nov 2026',
    amount: 340000,
    paid: 100000,
    balance: 240000,
    daysOverdue: null,
    status: 'Partly paid',
  },
  {
    id: 'INV-ROW-17',
    customerName: 'Royal Teak Traders',
    customerCode: 'CUS-2026-0061',
    invoiceNo: 'INV-2026-0272',
    invoiceDate: '02 Nov 2026',
    dueDate: '02 Dec 2026',
    amount: 225000,
    paid: 0,
    balance: 225000,
    daysOverdue: null,
    status: 'Unpaid',
  },
  {
    id: 'INV-ROW-18',
    customerName: 'Vimal & Sons',
    customerCode: 'CUS-2026-0062',
    invoiceNo: 'INV-2026-0275',
    invoiceDate: '07 Nov 2026',
    dueDate: '07 Dec 2026',
    amount: 90000,
    paid: 45000,
    balance: 45000,
    daysOverdue: null,
    status: 'Partly paid',
  },
];

export async function fetchSalesReportData(
  filters?: Partial<SalesReportFilters>,
  forcedState?: ViewState
) {
  await new Promise((r) => setTimeout(r, 120));

  if (forcedState === 'error') {
    throw new Error('Sales or payment data could not be loaded. Check your connection and try again.');
  }

  if (forcedState === 'empty') {
    return {
      kpis: {
        totalSalesFormatted: 'Rs. 0',
        totalSalesRaw: 0,
        quantitySoldM3: 0,
        outstandingFormatted: 'Rs. 0',
        outstandingRaw: 0,
        overdueFormatted: 'Rs. 0',
        overdueRaw: 0,
      },
      topCustomers: [],
      trend: [],
      productSales: [],
      ageingBuckets: [
        { id: 'not-yet-due', title: 'Not yet due', amount: 0, amountFormatted: '0', invoiceCount: 0, pctOfTotal: 0, tone: 'normal' as const },
        { id: '1-30', title: '1–30 days', amount: 0, amountFormatted: '0', invoiceCount: 0, pctOfTotal: 0, tone: 'normal' as const },
        { id: '31-60', title: '31–60 days', amount: 0, amountFormatted: '0', invoiceCount: 0, pctOfTotal: 0, tone: 'warn' as const },
        { id: '61-90', title: '61–90 days', amount: 0, amountFormatted: '0', invoiceCount: 0, pctOfTotal: 0, tone: 'warn' as const },
        { id: '90-plus', title: '90+ days', amount: 0, amountFormatted: '0', invoiceCount: 0, pctOfTotal: 0, tone: 'crit' as const },
      ],
      invoices: [],
      counts: { all: 0, unpaid: 0, overdue: 0, paid: 0 },
    };
  }

  let filteredInvoices = [...MOCK_INVOICES];

  if (filters?.tab) {
    if (filters.tab === 'UNPAID') {
      filteredInvoices = filteredInvoices.filter((inv) => inv.balance > 0);
    } else if (filters.tab === 'OVERDUE') {
      filteredInvoices = filteredInvoices.filter((inv) => inv.status === 'Overdue');
    } else if (filters.tab === 'PAID') {
      filteredInvoices = filteredInvoices.filter((inv) => inv.status === 'Paid');
    }
  }

  if (filters?.searchQuery && filters.searchQuery.trim() !== '') {
    const q = filters.searchQuery.toLowerCase().trim();
    filteredInvoices = filteredInvoices.filter(
      (inv) =>
        inv.customerName.toLowerCase().includes(q) ||
        inv.invoiceNo.toLowerCase().includes(q)
    );
  }

  let filteredProductSales = [...MOCK_PRODUCT_SALES];
  if (filters?.species && filters.species !== 'ALL') {
    filteredProductSales = filteredProductSales.filter(
      (p) => p.species.toUpperCase() === filters.species?.toUpperCase()
    );
  }

  const calculatedSalesTotal = filteredProductSales.reduce((s, p) => s + p.salesAmount, 0);
  const calculatedQtyTotal = filteredProductSales.reduce((s, p) => s + p.quantityM3, 0);

  const dynamicKpis: SalesOverviewKpis = {
    ...MOCK_SALES_KPIS,
    totalSalesRaw: calculatedSalesTotal,
    totalSalesFormatted:
      calculatedSalesTotal >= 1000000
        ? `Rs. ${(calculatedSalesTotal / 1000000).toFixed(1)}M`
        : `Rs. ${(calculatedSalesTotal / 1000).toFixed(0)}k`,
    quantitySoldM3: calculatedQtyTotal,
  };

  return {
    kpis: dynamicKpis,
    topCustomers: MOCK_TOP_CUSTOMERS,
    trend: MOCK_TREND_MONTHLY,
    productSales: filteredProductSales,
    ageingBuckets: MOCK_AGEING_BUCKETS,
    invoices: filteredInvoices,
    counts: {
      all: 86,
      unpaid: 24,
      overdue: 9,
      paid: 53,
    },
  };
}

export async function fetchCustomerStatement(
  customerCodeOrId: string,
  forceOverLimit: boolean = false
): Promise<CustomerStatementData> {
  await new Promise((r) => setTimeout(r, 80));

  const matchedCustomer = MOCK_INVOICES.find(
    (inv) =>
      inv.customerCode === customerCodeOrId ||
      inv.customerName.toLowerCase() === customerCodeOrId?.toLowerCase()
  );

  const customerName = matchedCustomer ? matchedCustomer.customerName : 'A. Perera Timber';
  const customerCode = matchedCustomer ? matchedCustomer.customerCode : (customerCodeOrId || 'CUS-2026-0045');

  if (forceOverLimit) {
    return {
      customerCode,
      customerName,
      contact: '077 123 4567',
      paymentTerms: '30 days',
      currency: 'LKR (Rs.)',
      creditLimit: 500000,
      outstanding: 620000,
      availableCredit: 0,
      isOverLimit: true,
      overLimitAmount: 120000,
      balanceAgeing: {
        notYetDue: 200000,
        days1_30: 250000,
        days31_60: 170000,
        days61_90: 0,
        days90Plus: 0,
      },
      transactions: [
        { date: '02 Oct 2026', documentNo: 'INV-2026-0214', debit: 250000, credit: null, balance: 250000 },
        { date: '15 Oct 2026', documentNo: 'RCT-2026-0098', debit: null, credit: 100000, balance: 150000 },
        { date: '02 Nov 2026', documentNo: 'INV-2026-0248', debit: 470000, credit: null, balance: 620000 },
      ],
    };
  }

  const outstanding = matchedCustomer ? matchedCustomer.balance : 150000;
  const creditLimit = 500000;
  const availableCredit = Math.max(0, creditLimit - outstanding);

  return {
    customerCode,
    customerName,
    contact: '077 123 4567',
    paymentTerms: '30 days',
    currency: 'LKR (Rs.)',
    creditLimit,
    outstanding,
    availableCredit,
    isOverLimit: false,
    balanceAgeing: {
      notYetDue: matchedCustomer?.status === 'Unpaid' ? outstanding : 0,
      days1_30: matchedCustomer?.status === 'Overdue' || matchedCustomer?.status === 'Partly paid' ? outstanding : 0,
      days31_60: 0,
      days61_90: 0,
      days90Plus: 0,
    },
    transactions: [
      {
        date: matchedCustomer?.invoiceDate || '02 Oct 2026',
        documentNo: matchedCustomer?.invoiceNo || 'INV-2026-0214',
        debit: matchedCustomer?.amount || 250000,
        credit: null,
        balance: matchedCustomer?.amount || 250000,
      },
      ...(matchedCustomer && matchedCustomer.paid > 0
        ? [
            {
              date: '15 Oct 2026',
              documentNo: 'RCT-2026-0098',
              debit: null,
              credit: matchedCustomer.paid,
              balance: matchedCustomer.balance,
            },
          ]
        : []),
    ],
  };
}

export async function fetchCustomerAccountDetail(
  customerId: string
): Promise<CustomerAccountDetail> {
  await new Promise((r) => setTimeout(r, 100));

  return {
    customerCode: customerId || 'CUS-2026-0045',
    customerName: 'A. Perera Timber',
    contact: '077 123 4567',
    paymentTerms: '30 days',
    creditLimit: 500000,
    outstanding: 150000,
    availableCredit: 350000,
    overdue: 150000,
    isOverLimit: false,
    balanceAgeing: {
      notYetDue: 0,
      days1_30: 150000,
      days31_60: 0,
      days61_90: 0,
      days90Plus: 0,
    },
    purchases: [
      {
        orderNo: 'SO-2026-0118',
        date: '02 Oct 2026',
        species: 'Teak',
        product: 'Dining Chair (Grade A · 450×450×950)',
        quantityM3: 20.0,
        value: 250000,
        invoiceNo: 'INV-2026-0214',
        status: 'Overdue',
      },
      {
        orderNo: 'SO-2026-0097',
        date: '05 Sep 2026',
        species: 'Mahogany',
        product: 'Coffee Table (Grade B · 1200×600×450)',
        quantityM3: 12.0,
        value: 144000,
        invoiceNo: 'INV-2026-0188',
        status: 'Paid',
      },
      {
        orderNo: 'SO-2026-0071',
        date: '14 Aug 2026',
        species: 'Teak',
        product: 'Dining Table (Grade B · 1800×900×750)',
        quantityM3: 10.0,
        value: 120000,
        invoiceNo: 'INV-2026-0162',
        status: 'Paid',
      },
    ],
    payments: [
      {
        receiptNo: 'RCT-2026-0098',
        date: '15 Oct 2026',
        method: 'Bank transfer',
        invoiceNo: 'INV-2026-0214',
        amount: 100000,
        recordedBy: 'Accountant',
      },
      {
        receiptNo: 'RCT-2026-0081',
        date: '20 Sep 2026',
        method: 'Cheque',
        invoiceNo: 'INV-2026-0188',
        amount: 144000,
        recordedBy: 'Accountant',
      },
      {
        receiptNo: 'RCT-2026-0066',
        date: '28 Aug 2026',
        method: 'Cash',
        invoiceNo: 'INV-2026-0162',
        amount: 120000,
        recordedBy: 'Accountant',
      },
    ],
    paymentSchedule: [
      {
        invoiceNo: 'INV-2026-0214',
        installmentNo: '1 of 2',
        dueDate: '15 Oct 2026',
        amount: 100000,
        paid: 100000,
        balance: 0,
        status: 'Paid',
      },
      {
        invoiceNo: 'INV-2026-0214',
        installmentNo: '2 of 2',
        dueDate: '01 Nov 2026',
        amount: 150000,
        paid: 0,
        balance: 150000,
        status: 'Overdue 12d',
      },
    ],
    totals: {
      totalPurchases: 1200000,
      totalPaid: 1050000,
      balance: 150000,
    },
  };
}
