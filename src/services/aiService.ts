import {
  ParsedChatResult,
  ParsedReceiptData,
  FinancialHealthScore,
  AiFinancialReport,
} from '../types/finance';

export interface FinancialProfilePayload {
  asOfDate: string;
  totalNetWorth: number;
  currentSisaKas: number;
  monthlyIncome: number;
  monthlyExpense: number;
  netCashflow: number;
  savingsRatePercent: number;
  emergencyFundMonths: number;
  accounts: Array<{
    name: string;
    type: string;
    provider: string;
    balance: number;
  }>;
  topExpenseCategories: Array<{
    category: string;
    amount: number;
    percentage: number;
  }>;
  budgets: Array<{
    category: string;
    limit: number;
    spent: number;
    percentUsed: number;
  }>;
  goals: Array<{
    title: string;
    category: string;
    currentAmount: number;
    targetAmount: number;
    percentComplete: number;
    targetDate: string;
  }>;
  debts: {
    totalPayableRemaining: number;
    totalReceivableRemaining: number;
    monthlyInstallmentCommitment: number;
    activeDebtsCount: number;
    items: Array<{
      title: string;
      type: string;
      remainingAmount: number;
      monthlyInstallment?: number;
      dueDate?: string;
    }>;
  };
}

export const aiService = {
  async parseReceipt(imageBase64: string, mimeType: string = 'image/jpeg'): Promise<ParsedReceiptData> {
    const response = await fetch('/api/ai/parse-receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, mimeType }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Gagal memproses struk (HTTP ${response.status})`);
    }

    return await response.json();
  },

  async parseChatMessage(message: string, financialContext?: any): Promise<ParsedChatResult> {
    const response = await fetch('/api/ai/parse-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, financialContext }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Gagal memproses pesan AI (HTTP ${response.status})`);
    }

    return await response.json();
  },

  async generateRecommendations(financialProfile: FinancialProfilePayload): Promise<AiFinancialReport> {
    const response = await fetch('/api/ai/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ financialProfile }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Gagal menyusun rekomendasi AI (HTTP ${response.status})`);
    }

    return await response.json();
  },

  async consultFinancialAdvisor(
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    financialProfile: FinancialProfilePayload
  ): Promise<{ reply: string; followUpSuggestions: string[] }> {
    const response = await fetch('/api/ai/consult', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, financialProfile }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Gagal menghubungi Konsultan AI (HTTP ${response.status})`);
    }

    return await response.json();
  },

  async getFinancialInsights(summaryData: any): Promise<FinancialHealthScore> {
    const response = await fetch('/api/ai/insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summaryData }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Gagal memuat analisis AI (HTTP ${response.status})`);
    }

    const data = await response.json();
    return {
      score: data.healthScore || 80,
      status: data.status || 'Sehat',
      savingsRate: summaryData.savingsRate || 0,
      emergencyFundMonths: summaryData.emergencyFundMonths || 0,
      budgetAdherence: summaryData.budgetAdherence || 90,
      insights: data.actionableTips || [],
    };
  },
};
