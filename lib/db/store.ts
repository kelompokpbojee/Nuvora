import "server-only";

import * as sqlite from "./sqlite-store";
import * as supabase from "./supabase-store";
import * as sqliteStage3 from "./sqlite-stage3-store";
import * as supabaseStage3 from "./supabase-stage3-store";
import * as sqliteStage4 from "./sqlite-stage4-store";
import * as supabaseStage4 from "./supabase-stage4-store";
import * as sqliteStage5 from "./sqlite-stage5-store";
import * as supabaseStage5 from "./supabase-stage5-store";
import { isSupabase } from "./driver";

/** Repository dispatcher. All calls are async; the driver is chosen at runtime. */
const sqliteImpl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabase as any)
  : (sqlite as any);
const stage3Impl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabaseStage3 as any)
  : (sqliteStage3 as any);
const stage4Impl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabaseStage4 as any)
  : (sqliteStage4 as any);
const stage5Impl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabaseStage5 as any)
  : (sqliteStage5 as any);

export const createUser = async (
  ...args: Parameters<typeof sqlite.createUser>
): Promise<Awaited<ReturnType<typeof sqlite.createUser>>> =>
  sqliteImpl.createUser(...args);

export const getUserByEmail = async (
  ...args: Parameters<typeof sqlite.getUserByEmail>
): Promise<Awaited<ReturnType<typeof sqlite.getUserByEmail>>> =>
  sqliteImpl.getUserByEmail(...args);

export const getUserById = async (
  ...args: Parameters<typeof sqlite.getUserById>
): Promise<Awaited<ReturnType<typeof sqlite.getUserById>>> =>
  sqliteImpl.getUserById(...args);

export const updateUserPassword = async (
  ...args: Parameters<typeof sqlite.updateUserPassword>
): Promise<Awaited<ReturnType<typeof sqlite.updateUserPassword>>> =>
  sqliteImpl.updateUserPassword(...args);

export const getProfile = async (
  ...args: Parameters<typeof sqlite.getProfile>
): Promise<Awaited<ReturnType<typeof sqlite.getProfile>>> =>
  sqliteImpl.getProfile(...args);

export const completeOnboarding = async (
  ...args: Parameters<typeof sqlite.completeOnboarding>
): Promise<Awaited<ReturnType<typeof sqlite.completeOnboarding>>> =>
  sqliteImpl.completeOnboarding(...args);

export const updateProfile = async (
  ...args: Parameters<typeof sqlite.updateProfile>
): Promise<Awaited<ReturnType<typeof sqlite.updateProfile>>> =>
  sqliteImpl.updateProfile(...args);

export const setBalanceHidden = async (
  ...args: Parameters<typeof sqlite.setBalanceHidden>
): Promise<Awaited<ReturnType<typeof sqlite.setBalanceHidden>>> =>
  sqliteImpl.setBalanceHidden(...args);

export const createSession = async (
  ...args: Parameters<typeof sqlite.createSession>
): Promise<Awaited<ReturnType<typeof sqlite.createSession>>> =>
  sqliteImpl.createSession(...args);

export const getSessionByTokenHash = async (
  ...args: Parameters<typeof sqlite.getSessionByTokenHash>
): Promise<Awaited<ReturnType<typeof sqlite.getSessionByTokenHash>>> =>
  sqliteImpl.getSessionByTokenHash(...args);

export const touchSession = async (
  ...args: Parameters<typeof sqlite.touchSession>
): Promise<Awaited<ReturnType<typeof sqlite.touchSession>>> =>
  sqliteImpl.touchSession(...args);

export const revokeSession = async (
  ...args: Parameters<typeof sqlite.revokeSession>
): Promise<Awaited<ReturnType<typeof sqlite.revokeSession>>> =>
  sqliteImpl.revokeSession(...args);

export const revokeAllSessions = async (
  ...args: Parameters<typeof sqlite.revokeAllSessions>
): Promise<Awaited<ReturnType<typeof sqlite.revokeAllSessions>>> =>
  sqliteImpl.revokeAllSessions(...args);

export const listSessions = async (
  ...args: Parameters<typeof sqlite.listSessions>
): Promise<Awaited<ReturnType<typeof sqlite.listSessions>>> =>
  sqliteImpl.listSessions(...args);

export const seedSystemCategories = async (
  ...args: Parameters<typeof sqlite.seedSystemCategories>
): Promise<Awaited<ReturnType<typeof sqlite.seedSystemCategories>>> =>
  sqliteImpl.seedSystemCategories(...args);

export const listCategories = async (
  ...args: Parameters<typeof sqlite.listCategories>
): Promise<Awaited<ReturnType<typeof sqlite.listCategories>>> =>
  sqliteImpl.listCategories(...args);

export const getCategory = async (
  ...args: Parameters<typeof sqlite.getCategory>
): Promise<Awaited<ReturnType<typeof sqlite.getCategory>>> =>
  sqliteImpl.getCategory(...args);

export const listAccounts = async (
  ...args: Parameters<typeof sqlite.listAccounts>
): Promise<Awaited<ReturnType<typeof sqlite.listAccounts>>> =>
  sqliteImpl.listAccounts(...args);

export const listArchivedAccounts = async (
  ...args: Parameters<typeof sqlite.listArchivedAccounts>
): Promise<Awaited<ReturnType<typeof sqlite.listArchivedAccounts>>> =>
  sqliteImpl.listArchivedAccounts(...args);

export const getAccount = async (
  ...args: Parameters<typeof sqlite.getAccount>
): Promise<Awaited<ReturnType<typeof sqlite.getAccount>>> =>
  sqliteImpl.getAccount(...args);

export const createAccount = async (
  ...args: Parameters<typeof sqlite.createAccount>
): Promise<Awaited<ReturnType<typeof sqlite.createAccount>>> =>
  sqliteImpl.createAccount(...args);

export const updateAccount = async (
  ...args: Parameters<typeof sqlite.updateAccount>
): Promise<Awaited<ReturnType<typeof sqlite.updateAccount>>> =>
  sqliteImpl.updateAccount(...args);

export const archiveAccount = async (
  ...args: Parameters<typeof sqlite.archiveAccount>
): Promise<Awaited<ReturnType<typeof sqlite.archiveAccount>>> =>
  sqliteImpl.archiveAccount(...args);

export const listTransactions = async (
  ...args: Parameters<typeof sqlite.listTransactions>
): Promise<Awaited<ReturnType<typeof sqlite.listTransactions>>> =>
  sqliteImpl.listTransactions(...args);

export const getTransaction = async (
  ...args: Parameters<typeof sqlite.getTransaction>
): Promise<Awaited<ReturnType<typeof sqlite.getTransaction>>> =>
  sqliteImpl.getTransaction(...args);

export const getTransactionByClientRequest = async (
  ...args: Parameters<typeof sqlite.getTransactionByClientRequest>
): Promise<Awaited<ReturnType<typeof sqlite.getTransactionByClientRequest>>> =>
  sqliteImpl.getTransactionByClientRequest(...args);

export const insertTransaction = async (
  ...args: Parameters<typeof sqlite.insertTransaction>
): Promise<Awaited<ReturnType<typeof sqlite.insertTransaction>>> =>
  sqliteImpl.insertTransaction(...args);

export const updateTransaction = async (
  ...args: Parameters<typeof sqlite.updateTransaction>
): Promise<Awaited<ReturnType<typeof sqlite.updateTransaction>>> =>
  sqliteImpl.updateTransaction(...args);

export const setTransactionStatus = async (
  ...args: Parameters<typeof sqlite.setTransactionStatus>
): Promise<Awaited<ReturnType<typeof sqlite.setTransactionStatus>>> =>
  sqliteImpl.setTransactionStatus(...args);

export const appendStatusHistory = async (
  ...args: Parameters<typeof sqlite.appendStatusHistory>
): Promise<Awaited<ReturnType<typeof sqlite.appendStatusHistory>>> =>
  sqliteImpl.appendStatusHistory(...args);

export const listStatusHistory = async (
  ...args: Parameters<typeof sqlite.listStatusHistory>
): Promise<Awaited<ReturnType<typeof sqlite.listStatusHistory>>> =>
  sqliteImpl.listStatusHistory(...args);

export const createTransfer = async (
  ...args: Parameters<typeof sqlite.createTransfer>
): Promise<Awaited<ReturnType<typeof sqlite.createTransfer>>> =>
  sqliteImpl.createTransfer(...args);

export const getTransfer = async (
  ...args: Parameters<typeof sqlite.getTransfer>
): Promise<Awaited<ReturnType<typeof sqlite.getTransfer>>> =>
  sqliteImpl.getTransfer(...args);

export const listTransfers = async (
  ...args: Parameters<typeof sqlite.listTransfers>
): Promise<Awaited<ReturnType<typeof sqlite.listTransfers>>> =>
  sqliteImpl.listTransfers(...args);

export const createRefund = async (
  ...args: Parameters<typeof sqlite.createRefund>
): Promise<Awaited<ReturnType<typeof sqlite.createRefund>>> =>
  sqliteImpl.createRefund(...args);

export const getRefund = async (
  ...args: Parameters<typeof sqlite.getRefund>
): Promise<Awaited<ReturnType<typeof sqlite.getRefund>>> =>
  sqliteImpl.getRefund(...args);

export const listRefunds = async (
  ...args: Parameters<typeof sqlite.listRefunds>
): Promise<Awaited<ReturnType<typeof sqlite.listRefunds>>> =>
  sqliteImpl.listRefunds(...args);

export const getRefundByClientRequest = async (
  ...args: Parameters<typeof sqlite.getRefundByClientRequest>
): Promise<Awaited<ReturnType<typeof sqlite.getRefundByClientRequest>>> =>
  sqliteImpl.getRefundByClientRequest(...args);

export const listBudgets = async (
  ...args: Parameters<typeof sqlite.listBudgets>
): Promise<Awaited<ReturnType<typeof sqlite.listBudgets>>> =>
  sqliteImpl.listBudgets(...args);

export const listAllBudgets = async (
  ...args: Parameters<typeof sqlite.listAllBudgets>
): Promise<Awaited<ReturnType<typeof sqlite.listAllBudgets>>> =>
  sqliteImpl.listAllBudgets(...args);

export const getBudget = async (
  ...args: Parameters<typeof sqlite.getBudget>
): Promise<Awaited<ReturnType<typeof sqlite.getBudget>>> =>
  sqliteImpl.getBudget(...args);

export const createBudget = async (
  ...args: Parameters<typeof sqlite.createBudget>
): Promise<Awaited<ReturnType<typeof sqlite.createBudget>>> =>
  sqliteImpl.createBudget(...args);

export const updateBudget = async (
  ...args: Parameters<typeof sqlite.updateBudget>
): Promise<Awaited<ReturnType<typeof sqlite.updateBudget>>> =>
  sqliteImpl.updateBudget(...args);

export const archiveBudget = async (
  ...args: Parameters<typeof sqlite.archiveBudget>
): Promise<Awaited<ReturnType<typeof sqlite.archiveBudget>>> =>
  sqliteImpl.archiveBudget(...args);

export const createReconciliation = async (
  ...args: Parameters<typeof sqlite.createReconciliation>
): Promise<Awaited<ReturnType<typeof sqlite.createReconciliation>>> =>
  sqliteImpl.createReconciliation(...args);

export const getReconciliation = async (
  ...args: Parameters<typeof sqlite.getReconciliation>
): Promise<Awaited<ReturnType<typeof sqlite.getReconciliation>>> =>
  sqliteImpl.getReconciliation(...args);

export const listReconciliations = async (
  ...args: Parameters<typeof sqlite.listReconciliations>
): Promise<Awaited<ReturnType<typeof sqlite.listReconciliations>>> =>
  sqliteImpl.listReconciliations(...args);

export const listAdjustments = async (
  ...args: Parameters<typeof sqlite.listAdjustments>
): Promise<Awaited<ReturnType<typeof sqlite.listAdjustments>>> =>
  sqliteImpl.listAdjustments(...args);

export const listAdjustmentsForUser = async (
  ...args: Parameters<typeof sqlite.listAdjustmentsForUser>
): Promise<Awaited<ReturnType<typeof sqlite.listAdjustmentsForUser>>> =>
  sqliteImpl.listAdjustmentsForUser(...args);

export const appendAudit = async (
  ...args: Parameters<typeof sqlite.appendAudit>
): Promise<Awaited<ReturnType<typeof sqlite.appendAudit>>> =>
  sqliteImpl.appendAudit(...args);

export const listAudit = async (
  ...args: Parameters<typeof sqlite.listAudit>
): Promise<Awaited<ReturnType<typeof sqlite.listAudit>>> =>
  sqliteImpl.listAudit(...args);

export const getIdempotentResult = async (
  ...args: Parameters<typeof sqlite.getIdempotentResult>
): Promise<Awaited<ReturnType<typeof sqlite.getIdempotentResult>>> =>
  sqliteImpl.getIdempotentResult(...args);

export const saveIdempotentResult = async (
  ...args: Parameters<typeof sqlite.saveIdempotentResult>
): Promise<Awaited<ReturnType<typeof sqlite.saveIdempotentResult>>> =>
  sqliteImpl.saveIdempotentResult(...args);

export const listCategoryRules = async (
  ...args: Parameters<typeof sqliteStage3.listCategoryRules>
): Promise<Awaited<ReturnType<typeof sqliteStage3.listCategoryRules>>> =>
  stage3Impl.listCategoryRules(...args);

export const createCategoryRule = async (
  ...args: Parameters<typeof sqliteStage3.createCategoryRule>
): Promise<Awaited<ReturnType<typeof sqliteStage3.createCategoryRule>>> =>
  stage3Impl.createCategoryRule(...args);

export const setCategoryRuleActive = async (
  ...args: Parameters<typeof sqliteStage3.setCategoryRuleActive>
): Promise<Awaited<ReturnType<typeof sqliteStage3.setCategoryRuleActive>>> =>
  stage3Impl.setCategoryRuleActive(...args);

export const deleteCategoryRule = async (
  ...args: Parameters<typeof sqliteStage3.deleteCategoryRule>
): Promise<Awaited<ReturnType<typeof sqliteStage3.deleteCategoryRule>>> =>
  stage3Impl.deleteCategoryRule(...args);

export const createImportBatch = async (
  ...args: Parameters<typeof sqliteStage3.createImportBatch>
): Promise<Awaited<ReturnType<typeof sqliteStage3.createImportBatch>>> =>
  stage3Impl.createImportBatch(...args);

export const completeImportBatch = async (
  ...args: Parameters<typeof sqliteStage3.completeImportBatch>
): Promise<Awaited<ReturnType<typeof sqliteStage3.completeImportBatch>>> =>
  stage3Impl.completeImportBatch(...args);

export const revokeImportBatch = async (
  ...args: Parameters<typeof sqliteStage3.revokeImportBatch>
): Promise<Awaited<ReturnType<typeof sqliteStage3.revokeImportBatch>>> =>
  stage3Impl.revokeImportBatch(...args);

export const getImportBatch = async (
  ...args: Parameters<typeof sqliteStage3.getImportBatch>
): Promise<Awaited<ReturnType<typeof sqliteStage3.getImportBatch>>> =>
  stage3Impl.getImportBatch(...args);

export const listImportBatches = async (
  ...args: Parameters<typeof sqliteStage3.listImportBatches>
): Promise<Awaited<ReturnType<typeof sqliteStage3.listImportBatches>>> =>
  stage3Impl.listImportBatches(...args);

export const listImportRows = async (
  ...args: Parameters<typeof sqliteStage3.listImportRows>
): Promise<Awaited<ReturnType<typeof sqliteStage3.listImportRows>>> =>
  stage3Impl.listImportRows(...args);

export const createRecurring = async (
  ...args: Parameters<typeof sqliteStage3.createRecurring>
): Promise<Awaited<ReturnType<typeof sqliteStage3.createRecurring>>> =>
  stage3Impl.createRecurring(...args);

export const listRecurring = async (
  ...args: Parameters<typeof sqliteStage3.listRecurring>
): Promise<Awaited<ReturnType<typeof sqliteStage3.listRecurring>>> =>
  stage3Impl.listRecurring(...args);

export const getRecurring = async (
  ...args: Parameters<typeof sqliteStage3.getRecurring>
): Promise<Awaited<ReturnType<typeof sqliteStage3.getRecurring>>> =>
  stage3Impl.getRecurring(...args);

export const updateRecurring = async (
  ...args: Parameters<typeof sqliteStage3.updateRecurring>
): Promise<Awaited<ReturnType<typeof sqliteStage3.updateRecurring>>> =>
  stage3Impl.updateRecurring(...args);

export const setRecurringFlag = async (
  ...args: Parameters<typeof sqliteStage3.setRecurringFlag>
): Promise<Awaited<ReturnType<typeof sqliteStage3.setRecurringFlag>>> =>
  stage3Impl.setRecurringFlag(...args);

export const recordExecution = async (
  ...args: Parameters<typeof sqliteStage3.recordExecution>
): Promise<Awaited<ReturnType<typeof sqliteStage3.recordExecution>>> =>
  stage3Impl.recordExecution(...args);

export const hasExecution = async (
  ...args: Parameters<typeof sqliteStage3.hasExecution>
): Promise<Awaited<ReturnType<typeof sqliteStage3.hasExecution>>> =>
  stage3Impl.hasExecution(...args);

export const listExecutionLogs = async (
  ...args: Parameters<typeof sqliteStage3.listExecutionLogs>
): Promise<Awaited<ReturnType<typeof sqliteStage3.listExecutionLogs>>> =>
  stage3Impl.listExecutionLogs(...args);

export const recordSyncOperation = async (
  ...args: Parameters<typeof sqliteStage4.recordSyncOperation>
): Promise<Awaited<ReturnType<typeof sqliteStage4.recordSyncOperation>>> =>
  stage4Impl.recordSyncOperation(...args);

export const getSyncOperation = async (
  ...args: Parameters<typeof sqliteStage4.getSyncOperation>
): Promise<Awaited<ReturnType<typeof sqliteStage4.getSyncOperation>>> =>
  stage4Impl.getSyncOperation(...args);

export const listSyncOperations = async (
  ...args: Parameters<typeof sqliteStage4.listSyncOperations>
): Promise<Awaited<ReturnType<typeof sqliteStage4.listSyncOperations>>> =>
  stage4Impl.listSyncOperations(...args);

export const appendObservability = async (
  ...args: Parameters<typeof sqliteStage4.appendObservability>
): Promise<Awaited<ReturnType<typeof sqliteStage4.appendObservability>>> =>
  stage4Impl.appendObservability(...args);

export const listObservability = async (
  ...args: Parameters<typeof sqliteStage4.listObservability>
): Promise<Awaited<ReturnType<typeof sqliteStage4.listObservability>>> =>
  stage4Impl.listObservability(...args);

export const listSavingsGoals = async (
  ...args: Parameters<typeof sqliteStage5.listSavingsGoals>
): Promise<Awaited<ReturnType<typeof sqliteStage5.listSavingsGoals>>> =>
  stage5Impl.listSavingsGoals(...args);

export const getSavingsGoal = async (
  ...args: Parameters<typeof sqliteStage5.getSavingsGoal>
): Promise<Awaited<ReturnType<typeof sqliteStage5.getSavingsGoal>>> =>
  stage5Impl.getSavingsGoal(...args);

export const createSavingsGoal = async (
  ...args: Parameters<typeof sqliteStage5.createSavingsGoal>
): Promise<Awaited<ReturnType<typeof sqliteStage5.createSavingsGoal>>> =>
  stage5Impl.createSavingsGoal(...args);

export const updateSavingsGoal = async (
  ...args: Parameters<typeof sqliteStage5.updateSavingsGoal>
): Promise<Awaited<ReturnType<typeof sqliteStage5.updateSavingsGoal>>> =>
  stage5Impl.updateSavingsGoal(...args);

export const archiveSavingsGoal = async (
  ...args: Parameters<typeof sqliteStage5.archiveSavingsGoal>
): Promise<Awaited<ReturnType<typeof sqliteStage5.archiveSavingsGoal>>> =>
  stage5Impl.archiveSavingsGoal(...args);

export const addSavingsContribution = async (
  ...args: Parameters<typeof sqliteStage5.addSavingsContribution>
): Promise<Awaited<ReturnType<typeof sqliteStage5.addSavingsContribution>>> =>
  stage5Impl.addSavingsContribution(...args);

export const listSavingsContributions = async (
  ...args: Parameters<typeof sqliteStage5.listSavingsContributions>
): Promise<Awaited<ReturnType<typeof sqliteStage5.listSavingsContributions>>> =>
  stage5Impl.listSavingsContributions(...args);

export const getNotificationPreferences = async (
  ...args: Parameters<typeof sqliteStage5.getNotificationPreferences>
): Promise<Awaited<ReturnType<typeof sqliteStage5.getNotificationPreferences>>> =>
  stage5Impl.getNotificationPreferences(...args);

export const updateNotificationPreferences = async (
  ...args: Parameters<typeof sqliteStage5.updateNotificationPreferences>
): Promise<Awaited<ReturnType<typeof sqliteStage5.updateNotificationPreferences>>> =>
  stage5Impl.updateNotificationPreferences(...args);

export const insertNotification = async (
  ...args: Parameters<typeof sqliteStage5.insertNotification>
): Promise<Awaited<ReturnType<typeof sqliteStage5.insertNotification>>> =>
  stage5Impl.insertNotification(...args);

export const getAiUsage = async (
  ...args: Parameters<typeof sqliteStage5.getAiUsage>
): Promise<Awaited<ReturnType<typeof sqliteStage5.getAiUsage>>> =>
  stage5Impl.getAiUsage(...args);

export const recordAiUsage = async (
  ...args: Parameters<typeof sqliteStage5.recordAiUsage>
): Promise<Awaited<ReturnType<typeof sqliteStage5.recordAiUsage>>> =>
  stage5Impl.recordAiUsage(...args);

export const saveAiRequest = async (
  ...args: Parameters<typeof sqliteStage5.saveAiRequest>
): Promise<Awaited<ReturnType<typeof sqliteStage5.saveAiRequest>>> =>
  stage5Impl.saveAiRequest(...args);

export const listAiRequests = async (
  ...args: Parameters<typeof sqliteStage5.listAiRequests>
): Promise<Awaited<ReturnType<typeof sqliteStage5.listAiRequests>>> =>
  stage5Impl.listAiRequests(...args);

export { SYSTEM_CATEGORIES } from "./sqlite-store";
export type { TxFilters, NewTransaction } from "./sqlite-store";
export type {
  CategoryRule, NewCategoryRule, ImportBatch, ImportRowRecord,
  RecurringTransaction, NewRecurring, ExecutionLog, Frequency,
} from "./sqlite-stage3-store";
export type { SyncOperation } from "./sqlite-stage4-store";
export type {
  SavingsGoal, SavingsContribution, NotificationPreferences, AiUsage,
} from "./sqlite-stage5-store";
