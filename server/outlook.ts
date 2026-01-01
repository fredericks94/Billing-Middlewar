// Outlook email integration using Microsoft Graph API
// Connected via Replit Outlook connector

import { Client } from '@microsoft/microsoft-graph-client';

let connectionSettings: any;

async function getAccessToken() {
  if (connectionSettings?.settings?.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  if (!hostname) {
    throw new Error('REPLIT_CONNECTORS_HOSTNAME not configured');
  }

  const response = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=outlook',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  );
  
  const data = await response.json();
  connectionSettings = data.items?.[0];

  if (!connectionSettings) {
    throw new Error('Outlook not connected');
  }

  const accessToken = connectionSettings?.settings?.access_token || 
                      connectionSettings?.settings?.oauth?.credentials?.access_token;

  if (!accessToken) {
    throw new Error('Outlook not connected - no access token available');
  }
  return accessToken;
}

// WARNING: Never cache this client.
// Access tokens expire, so a new client must be created each time.
async function getOutlookClient() {
  const accessToken = await getAccessToken();

  return Client.initWithMiddleware({
    authProvider: {
      getAccessToken: async () => accessToken
    }
  });
}

export interface OutlookEmail {
  id: string;
  subject: string;
  from: {
    emailAddress: {
      address: string;
      name: string;
    };
  };
  receivedDateTime: string;
  bodyPreview: string;
  body: {
    content: string;
    contentType: string;
  };
  hasAttachments: boolean;
  isRead: boolean;
}

export interface EmailAttachment {
  id: string;
  name: string;
  contentType: string;
  size: number;
  contentBytes?: string;
}

// Well-known folder names that can be used directly with Graph API
const WELL_KNOWN_FOLDERS = ['inbox', 'drafts', 'sentitems', 'deleteditems', 'junkemail', 'archive'];

async function getFolderIdByName(client: any, folderName: string): Promise<string> {
  // Check if it's a well-known folder (case-insensitive)
  const normalized = folderName.toLowerCase().replace(/\s+/g, '');
  if (WELL_KNOWN_FOLDERS.includes(normalized)) {
    return normalized;
  }
  
  // Otherwise, search for the folder by display name
  const folders = await client
    .api('/me/mailFolders')
    .select('id,displayName')
    .get();
  
  const folder = folders.value?.find((f: any) => 
    f.displayName.toLowerCase() === folderName.toLowerCase()
  );
  
  if (!folder) {
    throw new Error(`Folder "${folderName}" not found`);
  }
  
  return folder.id;
}

export async function fetchRecentEmails(folderNameOrId: string = 'inbox', count: number = 20): Promise<OutlookEmail[]> {
  try {
    const client = await getOutlookClient();
    const folderId = await getFolderIdByName(client, folderNameOrId);
    
    const response = await client
      .api(`/me/mailFolders/${folderId}/messages`)
      .top(count)
      .select('id,subject,from,receivedDateTime,bodyPreview,body,hasAttachments,isRead')
      .orderby('receivedDateTime desc')
      .get();

    return response.value || [];
  } catch (error) {
    console.error('Error fetching emails:', error);
    throw error;
  }
}

export async function fetchUnreadEmails(folderNameOrId: string = 'inbox', count: number = 50, daysBack: number = 14): Promise<OutlookEmail[]> {
  try {
    const client = await getOutlookClient();
    const folderId = await getFolderIdByName(client, folderNameOrId);
    
    // Calculate date from X days ago
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);
    const cutoffIso = cutoffDate.toISOString();
    
    const response = await client
      .api(`/me/mailFolders/${folderId}/messages`)
      .filter(`isRead eq false and receivedDateTime ge ${cutoffIso}`)
      .top(count)
      .select('id,subject,from,receivedDateTime,bodyPreview,body,hasAttachments,isRead')
      .orderby('receivedDateTime desc')
      .get();

    console.log(`Fetched ${response.value?.length || 0} unread emails from last ${daysBack} days`);
    return response.value || [];
  } catch (error) {
    console.error('Error fetching unread emails:', error);
    throw error;
  }
}

export async function fetchEmailAttachments(messageId: string): Promise<EmailAttachment[]> {
  try {
    const client = await getOutlookClient();
    
    const response = await client
      .api(`/me/messages/${messageId}/attachments`)
      .get();

    return response.value || [];
  } catch (error) {
    console.error('Error fetching attachments:', error);
    throw error;
  }
}

export async function getEmailById(messageId: string): Promise<OutlookEmail> {
  try {
    const client = await getOutlookClient();
    
    const email = await client
      .api(`/me/messages/${messageId}`)
      .select('id,subject,from,receivedDateTime,bodyPreview,body,hasAttachments,isRead')
      .get();

    return email;
  } catch (error) {
    console.error('Error fetching email by ID:', error);
    throw error;
  }
}

export async function markEmailAsRead(messageId: string): Promise<void> {
  try {
    const client = await getOutlookClient();
    
    await client
      .api(`/me/messages/${messageId}`)
      .patch({ isRead: true });
  } catch (error) {
    console.error('Error marking email as read:', error);
    throw error;
  }
}

export async function searchEmails(query: string, count: number = 20): Promise<OutlookEmail[]> {
  try {
    const client = await getOutlookClient();
    
    const response = await client
      .api('/me/messages')
      .search(`"${query}"`)
      .top(count)
      .select('id,subject,from,receivedDateTime,bodyPreview,body,hasAttachments,isRead')
      .get();

    return response.value || [];
  } catch (error) {
    console.error('Error searching emails:', error);
    throw error;
  }
}

export async function getMailFolders(): Promise<{ id: string; displayName: string; totalItemCount: number; unreadItemCount: number }[]> {
  try {
    const client = await getOutlookClient();
    
    const response = await client
      .api('/me/mailFolders')
      .select('id,displayName,totalItemCount,unreadItemCount')
      .get();

    return response.value || [];
  } catch (error) {
    console.error('Error fetching mail folders:', error);
    throw error;
  }
}

export async function testConnection(): Promise<{ connected: boolean; email?: string; error?: string }> {
  try {
    const client = await getOutlookClient();
    const me = await client.api('/me').select('mail,displayName').get();
    return { 
      connected: true, 
      email: me.mail || me.userPrincipalName 
    };
  } catch (error: any) {
    return { 
      connected: false, 
      error: error.message || 'Failed to connect to Outlook' 
    };
  }
}

export interface SendEmailOptions {
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  isHtml?: boolean;
  attachments?: {
    name: string;
    contentType: string;
    contentBytes: string; // Base64 encoded
  }[];
}

export async function sendEmail(options: SendEmailOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const client = await getOutlookClient();
    
    const message: any = {
      subject: options.subject,
      body: {
        contentType: options.isHtml ? 'HTML' : 'Text',
        content: options.body,
      },
      toRecipients: options.to.map(email => ({
        emailAddress: { address: email }
      })),
    };

    if (options.cc && options.cc.length > 0) {
      message.ccRecipients = options.cc.map(email => ({
        emailAddress: { address: email }
      }));
    }

    if (options.attachments && options.attachments.length > 0) {
      message.attachments = options.attachments.map(att => ({
        '@odata.type': '#microsoft.graph.fileAttachment',
        name: att.name,
        contentType: att.contentType,
        contentBytes: att.contentBytes,
      }));
    }

    const response = await client
      .api('/me/sendMail')
      .post({ message, saveToSentItems: true });

    return { success: true };
  } catch (error: any) {
    console.error('Error sending email:', error);
    return { 
      success: false, 
      error: error.message || 'Failed to send email' 
    };
  }
}
