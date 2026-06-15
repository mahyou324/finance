export type AIProvider = 'gemini' | 'fallback' | 'forza-ai' | 'local';

export interface AIConfig {
  provider: AIProvider;
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface AIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AICompletionRequest {
  messages: AIMessage[];
  systemPrompt?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface AICompletionResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export type StreamChunk = {
  type: 'text' | 'done' | 'error';
  content: string;
};

export interface AIProviderInterface {
  readonly name: AIProvider;
  complete(request: AICompletionRequest): Promise<AICompletionResponse>;
  completeStream?(request: AICompletionRequest): AsyncGenerator<StreamChunk>;
  isAvailable(): boolean;
}

export type AgentId =
  | 'strategic'
  | 'investment'
  | 'hr'
  | 'stock'
  | 'anomalies'
  | 'chat'
  | 'comptable'
  | 'fiscal'
  | 'financier'
  | 'commercial'
  | 'antiFraude';

export interface EnterpriseContext {
  companyName: string;
  sector: string;
  address: string;
  employeeCount: number;
  totalSalary: number;
  averageSalary: number;
  totalProducts: number;
  lowStockCount: number;
  totalRevenue: number;
  totalExpenses: number;
  netMargin: number;
  unpaidInvoicesCount: number;
  unpaidInvoicesAmount: number;
}

export interface AccountingSummary {
  totalJournalEntries: number;
  totalDebit: number;
  totalCredit: number;
  balance: number;
  accountCount: number;
  lastEntryDate: string | null;
}

export interface TreasurySummary {
  totalBankAccounts: number;
  totalBalance: number;
  reconciliationRate: number;
  lastReconciliationDate: string | null;
  monthlyCashflowIn: number;
  monthlyCashflowOut: number;
}

export interface CommercialSummary {
  totalClients: number;
  totalInvoices: number;
  totalPaid: number;
  totalUnpaid: number;
  unpaidRate: number;
  averageInvoiceAmount: number;
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
}

export interface PurchaseSummary {
  totalSuppliers: number;
  totalPurchases: number;
  stockValue: number;
  stockMovementCount: number;
  avgPurchaseCost: number;
}

export interface RichContext extends EnterpriseContext {
  lowStockProducts: Array<{ name: string; sku: string; quantity: number }>;
  paidInvoicesCount: number;
  totalInvoices: number;
  revenuePerEmployee: number;
  salaryToRevenueRatio: number;
  stockPurchaseCost: number;
  estimatedExpenses: boolean;
  totalClients: number;
  totalSuppliers: number;
  clientPaymentRate: number;
  trends: TrendData;
  accounting?: AccountingSummary;
  treasury?: TreasurySummary;
  commercial?: CommercialSummary;
  purchases?: PurchaseSummary;
  monthlyTrends?: MonthlyTrend[];
  kpiAlerts?: KPIAlert[];
}

export interface MonthlyTrend {
  month: string;
  revenue: number;
  expenses: number;
  netMargin: number;
}

export interface KPIAlert {
  metric: string;
  value: number;
  threshold: number;
  severity: 'info' | 'warning' | 'critical';
  message: string;
}

export interface TrendData {
  revenueChange: number | null;
  marginChange: number | null;
  labels: string[];
}

export interface AgentResult {
  success: boolean;
  content: string;
  error?: string;
  agentName: string;
  processingTime: number;
  data?: Record<string, unknown>;
}

export interface InvestmentProposal {
  id: string;
  title: string;
  description: string;
  type: 'expansion' | 'diversification' | 'digitalization' | 'optimization' | 'acquisition';
  estimatedROI: number;
  riskLevel: 'low' | 'medium' | 'high';
  requiredCapital: number;
  timeframe: string;
  steps: string[];
  confidence: number;
}

export interface AnomalyReport {
  summary: string;
  anomalies: Array<{
    description: string;
    severity: 'low' | 'medium' | 'high';
    potentialCause: string;
    recommendation: string;
    category: string;
  }>;
  riskScore: number;
  overallHealth: 'good' | 'fair' | 'critical';
}

export interface FinancialForecast {
  currentMonth: string;
  nextMonth: string;
  predictedRevenue: number;
  predictedExpenses: number;
  predictedNetMargin: number;
  confidence: number;
  riskFactors: string[];
  recommendations: string[];
}

export interface KPIReport {
  revenue: { value: number; trend: number; status: 'good' | 'warning' | 'critical' };
  margin: { value: number; trend: number; status: 'good' | 'warning' | 'critical' };
  cashflow: { value: number; trend: number; status: 'good' | 'warning' | 'critical' };
  payroll: { value: number; trend: number; status: 'good' | 'warning' | 'critical' };
  stock: { value: number; trend: number; status: 'good' | 'warning' | 'critical' };
  client: { value: number; trend: number; status: 'good' | 'warning' | 'critical' };
}

export interface StrategicRecommendation {
  priority: 'high' | 'medium' | 'low';
  category: string;
  title: string;
  description: string;
  expectedImpact: string;
  effort: string;
  timeline: string;
}
