import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './store';

const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl,
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.token;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    }
  }),
  tagTypes: [
    'Me',
    'Users',
    'Departments',
    'Repairs',
    'Repair',
    'ChangeRequests',
    'Suppliers',
    'Inventory',
    'Invoices',
    'Accounts',
    'Settings',
    'Dashboard',
    'Audit',
    'Chat'
  ],
  endpoints: (b) => ({
    // Auth
    login: b.mutation<any, { username: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body })
    }),

    // Users
    listUsers: b.query<any[], void>({ query: () => '/users', providesTags: ['Users'] }),
    createUser: b.mutation<any, any>({
      query: (body) => ({ url: '/users', method: 'POST', body }),
      invalidatesTags: ['Users']
    }),
    updateUser: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/users/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Users']
    }),
    deleteUser: b.mutation<any, string>({
      query: (id) => ({ url: `/users/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Users']
    }),

    // Departments
    listDepartments: b.query<any[], void>({ query: () => '/departments', providesTags: ['Departments'] }),
    createDepartment: b.mutation<any, any>({
      query: (body) => ({ url: '/departments', method: 'POST', body }),
      invalidatesTags: ['Departments']
    }),
    updateDepartment: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/departments/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Departments']
    }),
    deleteDepartment: b.mutation<any, string>({
      query: (id) => ({ url: `/departments/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Departments']
    }),
    getDepartmentDetails: b.query<any, string>({
      query: (id) => `/departments/${id}/details`,
      providesTags: ['Departments']
    }),
    addDepartmentTechnician: b.mutation<any, { id: string; userId: string }>({
      query: ({ id, userId }) => ({ url: `/departments/${id}/technicians`, method: 'POST', body: { userId } }),
      invalidatesTags: ['Departments']
    }),
    removeDepartmentTechnician: b.mutation<any, { id: string; userId: string }>({
      query: ({ id, userId }) => ({ url: `/departments/${id}/technicians/${userId}`, method: 'DELETE' }),
      invalidatesTags: ['Departments']
    }),
    assignMonitor: b.mutation<any, { id: string; monitorUserId: string | null }>({
      query: ({ id, monitorUserId }) => ({ url: `/departments/${id}/assign-monitor`, method: 'POST', body: { monitorUserId } }),
      invalidatesTags: ['Departments']
    }),

    // Repairs
    listRepairs: b.query<
      any[],
      | {
          q?: string;
          status?: string;
          datePreset?: string;
          from?: string;
          to?: string;
          technicianId?: string;
          departmentId?: string;
        }
      | void
    >({
      query: (params) => ({ url: '/repairs', params: params || undefined }),
      providesTags: ['Repairs']
    }),
    getRepair: b.query<any, string>({
      query: (id) => `/repairs/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Repair' as const, id }]
    }),
    createRepair: b.mutation<any, any>({
      query: (body) => ({ url: '/repairs', method: 'POST', body }),
      invalidatesTags: ['Repairs']
    }),
    updateRepairCore: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/repairs/${id}`, method: 'PUT', body }),
      invalidatesTags: (_r, _e, arg) => ['Repairs', { type: 'Repair', id: arg.id } as any]
    }),
    changeRepairStatus: b.mutation<any, { id: string; status: string; rejectedDeviceLocation?: 'بالمحل' | 'مع العميل' }>({
      query: ({ id, ...body }) => ({ url: `/repairs/${id}/status`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, arg) => ['Repairs', { type: 'Repair', id: arg.id } as any]
    }),
    updateRepairAssignment: b.mutation<
      any,
      { id: string; body: { currentDepartmentId?: string | null; assignedTechnicianId?: string | null } }
    >({
      query: ({ id, body }) => ({ url: `/repairs/${id}/assignment`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, arg) => ['Repairs', { type: 'Repair', id: arg.id } as any]
    }),
    updateRepairTech: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/repairs/${id}/tech`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, arg) => ['Repairs', { type: 'Repair', id: arg.id } as any]
    }),
    createChangeRequestForRepair: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/repairs/${id}/change-requests`, method: 'POST', body }),
      invalidatesTags: ['ChangeRequests']
    }),
    addPart: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/repairs/${id}/parts`, method: 'POST', body }),
      invalidatesTags: (_r, _e, arg) => ['Invoices', { type: 'Repair', id: arg.id } as any]
    }),
    addAttachmentLink: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/repairs/${id}/attachments/link`, method: 'POST', body }),
      invalidatesTags: (_r, _e, arg) => [{ type: 'Repair' as const, id: arg.id }]
    }),
    addAttachmentFile: b.mutation<any, { id: string; file: File }>({
      query: ({ id, file }) => {
        const fd = new FormData();
        fd.append('file', file);
        return { url: `/repairs/${id}/attachments/file`, method: 'POST', body: fd };
      },
      invalidatesTags: (_r, _e, arg) => [{ type: 'Repair' as const, id: arg.id }]
    }),
    markPartPaid: b.mutation<any, { id: string; partId: string; paid: boolean }>({
      query: ({ id, partId, paid }) => ({
        url: `/repairs/${id}/parts/${partId}/mark-paid`,
        method: 'PATCH',
        body: { paid }
      }),
      invalidatesTags: ['Invoices']
    }),
    addCustomerUpdate: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/repairs/${id}/customer-updates`, method: 'POST', body }),
      invalidatesTags: (_r, _e, arg) => [{ type: 'Repair' as const, id: arg.id }]
    }),
    addTechnicianRating: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/repairs/${id}/ratings`, method: 'POST', body }),
      invalidatesTags: (_r, _e, arg) => [{ type: 'Repair' as const, id: arg.id }]
    }),

    // Change Requests
    listChangeRequests: b.query<any[], void>({ query: () => '/change-requests', providesTags: ['ChangeRequests'] }),
    reviewChangeRequest: b.mutation<any, { id: string; body: { decision: 'approve' | 'reject'; note?: string } }>({
      query: ({ id, body }) => ({ url: `/change-requests/${id}/review`, method: 'POST', body }),
      invalidatesTags: ['ChangeRequests', 'Repairs', 'Repair']
    }),

    // Suppliers
    listSuppliers: b.query<any[], void>({ query: () => '/suppliers', providesTags: ['Suppliers'] }),
    suppliersSummary: b.query<any[], { from?: string; to?: string } | void>({
      query: (params) => ({ url: '/suppliers/summary', params: params || undefined }),
      providesTags: ['Suppliers']
    }),
    createSupplier: b.mutation<any, any>({
      query: (body) => ({ url: '/suppliers', method: 'POST', body }),
      invalidatesTags: ['Suppliers']
    }),
    updateSupplier: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/suppliers/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Suppliers']
    }),
    deleteSupplier: b.mutation<any, string>({
      query: (id) => ({ url: `/suppliers/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Suppliers']
    }),

    // Inventory
    listInventory: b.query<any[], void>({ query: () => '/inventory', providesTags: ['Inventory'] }),
    lowStock: b.query<any[], void>({ query: () => '/inventory/low-stock', providesTags: ['Inventory'] }),
    inventorySummary: b.query<any, void>({ query: () => '/inventory/summary', providesTags: ['Inventory'] }),
    createInventoryItem: b.mutation<any, any>({
      query: (body) => ({ url: '/inventory', method: 'POST', body }),
      invalidatesTags: ['Inventory']
    }),
    updateInventoryItem: b.mutation<any, { id: string; body: any }>({
      query: ({ id, body }) => ({ url: `/inventory/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Inventory']
    }),
    deleteInventoryItem: b.mutation<any, string>({
      query: (id) => ({ url: `/inventory/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Inventory']
    }),

    // Invoices
    partsInvoices: b.query<any, { from?: string; to?: string; paid?: string } | void>({
      query: (params) => ({ url: '/invoices/parts', params: params || undefined }),
      providesTags: ['Invoices']
    }),

    // Accounts
    accountsSummary: b.query<any, void>({ query: () => '/accounts/summary', providesTags: ['Accounts'] }),
    listTransactions: b.query<any[], void>({ query: () => '/accounts/transactions', providesTags: ['Accounts'] }),
    createTransaction: b.mutation<any, any>({
      query: (body) => ({ url: '/accounts/transactions', method: 'POST', body }),
      invalidatesTags: ['Accounts']
    }),
    deleteTransaction: b.mutation<any, string>({
      query: (id) => ({ url: `/accounts/transactions/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Accounts']
    }),

    // Settings
    getSettings: b.query<any, void>({ query: () => '/settings', providesTags: ['Settings'] }),
    putSettings: b.mutation<any, any>({
      query: (body) => ({ url: '/settings', method: 'PUT', body }),
      invalidatesTags: ['Settings']
    }),

    // Dashboard
    dashboard: b.query<any, void>({ query: () => '/dashboard', providesTags: ['Dashboard'] }),

    // Audit (Readable)
    listAudit: b.query<any, { q?: string } | void>({
      query: (arg) => {
        const q = (arg as any)?.q ? `?q=${encodeURIComponent((arg as any).q)}` : '';
        return { url: `/audit${q}` };
      },
      providesTags: ['Audit']
    }),
    resolveAuditRefs: b.mutation<
      any,
      { userIds?: string[]; repairIds?: string[]; departmentIds?: string[]; supplierIds?: string[]; transactionIds?: string[] }
    >({
      query: (body) => ({ url: `/audit/resolve`, method: 'POST', body })
    }),

    // Chat
    listDm: b.query<any[], string>({ query: (userId) => `/chat/dm/${userId}`, providesTags: ['Chat'] }),
    sendDm: b.mutation<any, { userId: string; body: any }>({
      query: ({ userId, body }) => ({ url: `/chat/dm/${userId}`, method: 'POST', body }),
      invalidatesTags: ['Chat']
    }),
    listRepairChat: b.query<any[], string>({ query: (repairId) => `/chat/repair/${repairId}`, providesTags: ['Chat'] }),
    sendRepairChat: b.mutation<any, { repairId: string; body: any }>({
      query: ({ repairId, body }) => ({ url: `/chat/repair/${repairId}`, method: 'POST', body }),
      invalidatesTags: ['Chat']
    }),

    // Public
    publicRepair: b.query<any, string>({ query: (token) => `/public/repairs/${token}` }),
    publicFeedback: b.mutation<any, { token: string; body: any }>({
      query: ({ token, body }) => ({ url: `/public/repairs/${token}/feedback`, method: 'POST', body })
    })
  })
});

export const {
  useLoginMutation,

  useListUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,

  useListDepartmentsQuery,
  useGetDepartmentDetailsQuery,
  useAddDepartmentTechnicianMutation,
  useRemoveDepartmentTechnicianMutation,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
  useAssignMonitorMutation,

  useListRepairsQuery,
  useGetRepairQuery,
  useCreateRepairMutation,
  useUpdateRepairCoreMutation,
  useChangeRepairStatusMutation,
  useUpdateRepairAssignmentMutation,
  useUpdateRepairTechMutation,
  useCreateChangeRequestForRepairMutation,
  useAddPartMutation,
  useAddAttachmentLinkMutation,
  useAddAttachmentFileMutation,
  useMarkPartPaidMutation,
  useAddCustomerUpdateMutation,
  useAddTechnicianRatingMutation,

  useListChangeRequestsQuery,
  useReviewChangeRequestMutation,

  useListSuppliersQuery,
  useSuppliersSummaryQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,

  useListInventoryQuery,
  useLowStockQuery,
  useInventorySummaryQuery,
  useCreateInventoryItemMutation,
  useUpdateInventoryItemMutation,
  useDeleteInventoryItemMutation,

  usePartsInvoicesQuery,

  useAccountsSummaryQuery,
  useListTransactionsQuery,
  useCreateTransactionMutation,
  useDeleteTransactionMutation,

  useGetSettingsQuery,
  usePutSettingsMutation,

  useDashboardQuery,

  useListAuditQuery,
  useResolveAuditRefsMutation,

  useListDmQuery,
  useSendDmMutation,
  useListRepairChatQuery,
  useSendRepairChatMutation,

  usePublicRepairQuery,
  usePublicFeedbackMutation
} = api;

// Aliases for compatibility
export const useUpdateSettingsMutation = usePutSettingsMutation;
export const useListAuditReadableQuery = useListAuditQuery;
