import { apiCall } from './api';

class DataExportService {
  // Get export data with filters
  static async getExportData(filters) {
    try {
      const response = await apiCall('/export/data', {
        method: 'POST',
        body: JSON.stringify(filters)
      });
      return response;
    } catch (error) {
      console.error('Error fetching export data:', error);
      throw error;
    }
  }

  // Get available filter options
  static async getFilterOptions() {
    try {
      const response = await apiCall('/export/filter-options');
      return response;
    } catch (error) {
      console.error('Error fetching filter options:', error);
      throw error;
    }
  }

  // Export data as CSV
  static async exportCSV(data, selectedFields) {
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'https://prompt-engine-be-production-0276.up.railway.app/api'}/export/export/csv`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          data,
          selectedFields
        })
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'video_generations_export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      return { success: true };
    } catch (error) {
      console.error('Error exporting CSV:', error);
      throw error;
    }
  }

  // Export data as PDF
  static async exportPDF(data, selectedFields) {
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'https://prompt-engine-be-production-0276.up.railway.app/api'}/export/export/pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          data,
          selectedFields
        })
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'video_generations_export.pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      return { success: true };
    } catch (error) {
      console.error('Error exporting PDF:', error);
      throw error;
    }
  }

  static async exportNDJSON(data, selectedFields) {
    try {
      // Filter data based on selected fields
      const filteredData = data.map(item => {
        const filteredItem = {};
        Object.keys(selectedFields).forEach(field => {
          if (selectedFields[field] && item[field] !== undefined) {
            filteredItem[field] = item[field];
          }
        });
        return filteredItem;
      });

      // Convert to NDJSON format (one JSON object per line)
      const ndjsonContent = filteredData.map(item => JSON.stringify(item)).join('\n');

      // Create blob and download
      const blob = new Blob([ndjsonContent], { type: 'application/x-ndjson' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'video_generations_export.ndjson');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      return { success: true };
    } catch (error) {
      console.error('Error exporting NDJSON:', error);
      throw error;
    }
  }
}

export default DataExportService;
