/**
 * SPORTLINK — Contact Us Page Controller
 * Connects both guests and signed-in users to POST /api/support/contact/.
 */

import { getCurrentUser } from '../auth.js';
import { getContactMessages, saveContactMessages, getCurrentJalaliTimestamp } from '../storage.js';
import { submitContactMessage } from '../api/user.js';
import { validateRequiredText, validateEmail } from '../validation.js';
import { showToast, setButtonLoading } from '../components/ui.js';

const DEMO_CONTACT_FALLBACK =
  Boolean(import.meta.env?.DEV) && import.meta.env?.VITE_USE_API_CLUBS !== 'true';

export function initContactPage() {
  const form = document.getElementById('contact-form');
  const nameEl = document.getElementById('contact-name');
  const emailEl = document.getElementById('contact-email');
  const subjectEl = document.getElementById('contact-subject');
  const msgEl = document.getElementById('contact-message');
  const submitBtn = document.getElementById('contact-submit-btn');
  const successAlert = document.getElementById('contact-success-alert');

  const user = getCurrentUser();
  if (user) {
    if (nameEl && !nameEl.value) {
      nameEl.value = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    }
    if (emailEl && !emailEl.value && user.email) {
      emailEl.value = user.email;
    }
  }

  let submitting = false;

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (successAlert) successAlert.hidden = true;

    const vName = validateRequiredText(nameEl?.value, 'نام و نام خانوادگی', 2, 80);
    const vEmail = validateEmail(emailEl?.value, true);
    const vSubject = validateRequiredText(subjectEl?.value, 'موضوع پیام', 3, 120);
    const vMsg = validateRequiredText(msgEl?.value, 'متن پیام', 10, 1000);

    document.getElementById('contact-name-error').textContent = vName.valid ? '' : vName.message;
    document.getElementById('contact-email-error').textContent = vEmail.valid ? '' : vEmail.message;
    document.getElementById('contact-subject-error').textContent = vSubject.valid ? '' : vSubject.message;
    document.getElementById('contact-message-error').textContent = vMsg.valid ? '' : vMsg.message;

    if (!vName.valid || !vEmail.valid || !vSubject.valid || !vMsg.valid) return;

    if (DEMO_CONTACT_FALLBACK) {
      const messages = getContactMessages();
      messages.unshift({
        id: `msg-${Date.now()}`,
        senderName: vName.value,
        senderEmail: vEmail.normalized,
        subject: vSubject.value,
        message: vMsg.value,
        userId: user?.id || null,
        status: 'جدید',
        submittedAtJalali: getCurrentJalaliTimestamp(),
      });
      saveContactMessages(messages.slice(0, 100));
      form.reset();
      if (successAlert) {
        successAlert.className = 'form-alert is-success';
        successAlert.textContent = 'پیام شما با موفقیت در حالت نمایشی ثبت شد. تیم پشتیبانی SPORTLINK به‌زودی بررسی خواهد کرد.';
        successAlert.hidden = false;
      }
      showToast({ type: 'success', message: 'پیام شما با موفقیت ثبت شد.' });
      return;
    }

    submitting = true;
    setButtonLoading(submitBtn, true, 'در حال ارسال...');

    try {
      const res = await submitContactMessage({
        senderName: vName.value,
        senderEmail: vEmail.normalized,
        subject: vSubject.value,
        message: vMsg.value,
      });
      form.reset();
      if (successAlert) {
        successAlert.className = 'form-alert is-success';
        successAlert.textContent = res.detail;
        successAlert.hidden = false;
      }
      showToast({ type: 'success', message: 'پیام شما با موفقیت ثبت شد.' });
    } catch (error) {
      if (successAlert) {
        successAlert.className = `form-alert ${error?.status === 0 ? 'is-info' : 'is-error'}`;
        successAlert.textContent = error?.message || 'ارسال پیام ممکن نشد. لطفاً دوباره تلاش کنید.';
        successAlert.hidden = false;
      }
      const fieldMap = {
        sender_name: 'contact-name-error',
        sender_email: 'contact-email-error',
        subject: 'contact-subject-error',
        message: 'contact-message-error',
      };
      const targetErrId = fieldMap[error?.detail?.field];
      if (targetErrId) {
        const el = document.getElementById(targetErrId);
        if (el) el.textContent = error.message;
      }
    } finally {
      submitting = false;
      setButtonLoading(submitBtn, false);
    }
  });
}
