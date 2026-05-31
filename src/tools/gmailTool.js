// src/tools/gmailTool.js
const { google } = require('googleapis');
const config = require('../config');
const logger = require('../utils/logger');

class GmailTool {
  constructor() {
    this.oauth2Client = new google.auth.OAuth2(
      config.gmail.clientId,
      config.gmail.clientSecret,
      'https://developers.google.com/oauthplayground'
    );

    this.oauth2Client.setCredentials({
      refresh_token: config.gmail.refreshToken,
    });

    this.gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
  }

  /**
   * Send an email
   * @param {Object} options - to, subject, body, threadId
   * @returns {Object} Sent message metadata
   */
  async sendEmail({ to, subject, body, threadId = null }) {
    try {
      logger.info('Gmail: Sending email', { to, subject });

      const trackingPixel = `<img src="https://yourapp.com/track/open/${Date.now()}" width="1" height="1" />`;
      const htmlBody = `${body}${trackingPixel}`;

      const message = [
        `From: ${config.gmail.senderEmail}`,
        `To: ${to}`,
        `Subject: ${subject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=utf-8',
        '',
        htmlBody,
      ].join('\n');

      const encoded = Buffer.from(message).toString('base64url');

      const params = {
        userId: 'me',
        requestBody: { raw: encoded },
      };

      if (threadId) params.requestBody.threadId = threadId;

      const res = await this.gmail.users.messages.send(params);

      logger.info('Gmail: Email sent successfully', {
        messageId: res.data.id,
        threadId: res.data.threadId,
      });

      return {
        messageId: res.data.id,
        threadId: res.data.threadId,
        sentAt: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Gmail sendEmail failed', { to, error: error.message });
      throw error;
    }
  }

  /**
   * Fetch unread replies in inbox
   * @returns {Array} List of reply messages
   */
  async fetchReplies() {
    try {
      logger.info('Gmail: Fetching unread replies');

      const res = await this.gmail.users.messages.list({
        userId: 'me',
        q: 'is:unread in:inbox',
        maxResults: 50,
      });

      const messages = res.data.messages || [];
      const replies = [];

      for (const msg of messages) {
        const full = await this.gmail.users.messages.get({
          userId: 'me',
          id: msg.id,
          format: 'full',
        });

        const headers = full.data.payload.headers;
        const getHeader = (name) =>
          headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;

        const bodyData =
          full.data.payload.body?.data ||
          full.data.payload.parts?.find((p) => p.mimeType === 'text/plain')?.body?.data;

        const bodyText = bodyData
          ? Buffer.from(bodyData, 'base64').toString('utf-8')
          : '';

        replies.push({
          messageId: full.data.id,
          threadId: full.data.threadId,
          from: getHeader('From'),
          subject: getHeader('Subject'),
          date: getHeader('Date'),
          body: bodyText,
          snippet: full.data.snippet,
        });
      }

      logger.info(`Gmail: Fetched ${replies.length} replies`);
      return replies;
    } catch (error) {
      logger.error('Gmail fetchReplies failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Mark message as read
   * @param {string} messageId
   */
  async markAsRead(messageId) {
    try {
      await this.gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: { removeLabelIds: ['UNREAD'] },
      });
      logger.info('Gmail: Marked message as read', { messageId });
    } catch (error) {
      logger.error('Gmail markAsRead failed', { messageId, error: error.message });
    }
  }
}

module.exports = new GmailTool();
