// useDocumentUpload.js - Gestion optimisée de l'upload
import { useState } from 'react';
import { API_BASE_URL } from './config';

export const useDocumentUpload = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadDocument = async (file, metadata) => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', metadata.title);
      formData.append('type', metadata.type);
      formData.append('description', metadata.description);
      formData.append('confidentiality', metadata.confidentiality);
      formData.append('patientId', metadata.patientId);

      const token = localStorage.getItem('token');
      
      const xhr = new XMLHttpRequest();
      
      return new Promise((resolve, reject) => {
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded * 100) / event.total);
            setUploadProgress(progress);
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status === 200) {
            const response = JSON.parse(xhr.responseText);
            setIsUploading(false);
            setUploadProgress(100);
            resolve({ success: true, data: response });
          } else {
            const error = JSON.parse(xhr.responseText)?.msg || 'Erreur upload';
            setIsUploading(false);
            resolve({ success: false, error });
          }
        });

        xhr.addEventListener('error', () => {
          setIsUploading(false);
          resolve({ success: false, error: 'Erreur réseau' });
        });

        xhr.open('POST', `${API_BASE_URL}/documents/upload`);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.send(formData);
      });

    } catch (error) {
      setIsUploading(false);
      return { success: false, error: error.message };
    }
  };

  return {
    uploadDocument,
    isUploading,
    uploadProgress
  };
};