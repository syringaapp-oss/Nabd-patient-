// Driver + Pharmacy API helpers (NestJS via /api/v2)
import { api } from './client';

export const driverApi = {
  online: (location?: { lat: number; lng: number }) => api.post('/drivers/online', { location }),
  offline: () => api.post('/drivers/offline'),
  shift: () => api.get('/drivers/shift'),
  location: (loc: { lat: number; lng: number; heading?: number; speed?: number }) => api.post('/drivers/location', loc),
  available: () => api.get('/drivers/orders/available'),
  active: () => api.get('/drivers/orders/active'),
  history: () => api.get('/drivers/orders/history'),
  accept: (id: string) => api.post(`/drivers/orders/${id}/accept`),
  pickup: (id: string) => api.post(`/drivers/orders/${id}/pickup`),
  deliver: (id: string, proof?: { signature?: string; photo?: string }) => api.post(`/drivers/orders/${id}/deliver`, proof || {}),
};

export const pharmacyApi = {
  incoming: () => api.get('/pharmacy/orders/incoming'),
  preparing: () => api.get('/pharmacy/orders/preparing'),
  ready: () => api.get('/pharmacy/orders/ready'),
  completed: () => api.get('/pharmacy/orders/completed'),
  accept: (id: string) => api.post(`/pharmacy/orders/${id}/accept`),
  reject: (id: string, reason: string) => api.post(`/pharmacy/orders/${id}/reject`, { reason }),
  setPreparing: (id: string) => api.post(`/pharmacy/orders/${id}/preparing`),
  setReady: (id: string) => api.post(`/pharmacy/orders/${id}/ready`),
  partial: (id: string, unavailable: string[]) => api.post(`/pharmacy/orders/${id}/partial`, { unavailable_medicine_ids: unavailable }),
  inventory: () => api.get('/pharmacy/inventory'),
  setStock: (medicine_id: string, stock_qty: number) => api.post('/pharmacy/inventory/stock', { medicine_id, stock_qty }),
  addMedicine: (data: any) => api.post('/pharmacy/inventory/add', data),
};
