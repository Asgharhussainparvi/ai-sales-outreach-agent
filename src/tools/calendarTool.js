// src/tools/calendarTool.js
const { google } = require('googleapis');
const config = require('../config');
const logger = require('../utils/logger');

class CalendarTool {
  constructor() {
    this.oauth2Client = new google.auth.OAuth2(
      config.googleCalendar.clientId,
      config.googleCalendar.clientSecret,
      'https://developers.google.com/oauthplayground'
    );

    this.oauth2Client.setCredentials({
      refresh_token: config.googleCalendar.refreshToken,
    });

    this.calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });
    this.calendarId = config.googleCalendar.calendarId || 'primary';
  }

  /**
   * Get available slots for next N days
   * @param {number} days - Number of days to look ahead
   * @param {number} slotDurationMins - Duration of each slot
   * @returns {Array} Available time slots
   */
  async getAvailableSlots(days = 7, slotDurationMins = 30) {
    try {
      logger.info('Calendar: Fetching available slots', { days, slotDurationMins });

      const now = new Date();
      const future = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

      const res = await this.calendar.freebusy.query({
        requestBody: {
          timeMin: now.toISOString(),
          timeMax: future.toISOString(),
          items: [{ id: this.calendarId }],
        },
      });

      const busySlots = res.data.calendars[this.calendarId]?.busy || [];
      const availableSlots = this._computeAvailableSlots(now, future, busySlots, slotDurationMins);

      logger.info(`Calendar: Found ${availableSlots.length} available slots`);
      return availableSlots;
    } catch (error) {
      logger.error('Calendar getAvailableSlots failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Book a meeting
   * @param {Object} options
   * @returns {Object} Created event
   */
  async bookMeeting({ title, startTime, endTime, attendeeEmail, description = '' }) {
    try {
      logger.info('Calendar: Booking meeting', { title, attendeeEmail, startTime });

      const event = {
        summary: title,
        description,
        start: { dateTime: startTime, timeZone: 'UTC' },
        end: { dateTime: endTime, timeZone: 'UTC' },
        attendees: [{ email: attendeeEmail }],
        conferenceData: {
          createRequest: {
            requestId: `meet-${Date.now()}`,
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        },
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 24 * 60 },
            { method: 'popup', minutes: 15 },
          ],
        },
      };

      const res = await this.calendar.events.insert({
        calendarId: this.calendarId,
        requestBody: event,
        conferenceDataVersion: 1,
        sendUpdates: 'all',
      });

      logger.info('Calendar: Meeting booked', { eventId: res.data.id });

      return {
        eventId: res.data.id,
        title: res.data.summary,
        startTime: res.data.start.dateTime,
        endTime: res.data.end.dateTime,
        meetLink: res.data.hangoutLink,
        htmlLink: res.data.htmlLink,
        attendees: res.data.attendees,
      };
    } catch (error) {
      logger.error('Calendar bookMeeting failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Compute free slots from busy periods
   */
  _computeAvailableSlots(start, end, busySlots, durationMins) {
    const slots = [];
    const slotMs = durationMins * 60 * 1000;
    const workStart = 9; // 9 AM
    const workEnd = 17;  // 5 PM

    let cursor = new Date(start);

    while (cursor < end) {
      const hour = cursor.getHours();
      const day = cursor.getDay();

      // Skip weekends and outside working hours
      if (day === 0 || day === 6 || hour < workStart || hour >= workEnd) {
        cursor = new Date(cursor.getTime() + slotMs);
        continue;
      }

      const slotEnd = new Date(cursor.getTime() + slotMs);
      const isConflict = busySlots.some(
        (b) => new Date(b.start) < slotEnd && new Date(b.end) > cursor
      );

      if (!isConflict) {
        slots.push({
          start: cursor.toISOString(),
          end: slotEnd.toISOString(),
          label: cursor.toLocaleString('en-US', {
            weekday: 'short', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit',
          }),
        });
      }

      cursor = new Date(cursor.getTime() + slotMs);
    }

    return slots.slice(0, 10); // Return top 10
  }
}

module.exports = new CalendarTool();
