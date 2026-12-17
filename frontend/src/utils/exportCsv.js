import api from '../api/axios';

/**
 * Download a CSV file from an authenticated API endpoint via Axios.
 */
export async function downloadCsv(endpoint, filename) {
  const response = await api.get(endpoint, { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
