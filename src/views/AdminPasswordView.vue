<template>
  <div class="pwd-screen">
    <form class="pwd-card" @submit.prevent="handleSubmit">
      <div class="pwd-brand">
        <div class="pwd-brand-left">
          <span class="brand-dot" />
          <h1>{{ t('pwd.title') }}</h1>
        </div>
        <button type="button" class="lang-btn" @click="toggleLocale">{{ t('lang.switch') }}</button>
      </div>

      <template v-if="!checked">
        <p class="pwd-sub">{{ t('pwd.checking') }}</p>
      </template>

      <template v-else-if="!initialized">
        <p class="pwd-sub">{{ t('pwd.notInitialized') }}</p>
        <button type="button" class="btn btn-primary pwd-btn" @click="router.replace('/admin')">
          {{ t('pwd.goSetup') }}
        </button>
      </template>

      <template v-else>
        <p class="pwd-sub">{{ t('pwd.desc') }}</p>
        <input
          v-model="oldPassword"
          type="password"
          class="input pwd-input"
          :placeholder="t('pwd.oldPlaceholder')"
          autocomplete="current-password"
          autofocus
        />
        <input
          v-model="newPassword"
          type="password"
          class="input pwd-input"
          :placeholder="t('pwd.newPlaceholder')"
          autocomplete="new-password"
        />
        <input
          v-model="confirmPassword"
          type="password"
          class="input pwd-input"
          :placeholder="t('pwd.confirmPlaceholder')"
          autocomplete="new-password"
        />
        <p v-if="errorMsg" class="pwd-error">{{ errorMsg }}</p>
        <p v-if="successMsg" class="pwd-success">{{ successMsg }}</p>
        <button type="submit" class="btn btn-primary pwd-btn" :disabled="submitting">
          {{ submitting ? t('pwd.submitting') : t('pwd.submit') }}
        </button>
        <div class="pwd-footer">
          <router-link to="/admin" class="link-btn">{{ t('pwd.backAdmin') }}</router-link>
        </div>
      </template>
    </form>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { changeAdminPassword, checkAdminAuth } from '../api'
import { useI18n } from '../i18n'

const router = useRouter()
const { t, toggleLocale } = useI18n()

const checked = ref(false)
const initialized = ref(true)
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const errorMsg = ref('')
const successMsg = ref('')
const submitting = ref(false)

async function handleSubmit() {
  errorMsg.value = ''
  successMsg.value = ''
  const oldPwd = oldPassword.value
  const nextPwd = newPassword.value.trim()
  if (!oldPwd) {
    errorMsg.value = t('pwd.errOldRequired')
    return
  }
  if (nextPwd.length < 4) {
    errorMsg.value = t('pwd.errTooShort')
    return
  }
  if (nextPwd !== confirmPassword.value.trim()) {
    errorMsg.value = t('pwd.errMismatch')
    return
  }
  submitting.value = true
  try {
    await changeAdminPassword(oldPwd, nextPwd)
    oldPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    successMsg.value = t('pwd.success')
    setTimeout(() => {
      router.replace('/admin')
    }, 900)
  } catch (err: any) {
    errorMsg.value = err?.message || t('pwd.errFailed')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  const status = await checkAdminAuth()
  initialized.value = status.initialized
  checked.value = true
})
</script>

<style scoped>
.pwd-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #1b283b 0%, #0f1726 100%);
  padding: 24px;
}

.pwd-card {
  width: min(390px, 100%);
  background: #ffffff;
  border-radius: 14px;
  padding: 32px 28px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pwd-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.pwd-brand-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lang-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.lang-btn:hover {
  background: #f1f5f9;
}

.brand-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #2563eb;
}

.pwd-brand h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #1e293b;
}

.pwd-sub {
  margin: 0;
  font-size: 13px;
  color: #64748b;
  line-height: 1.5;
}

.input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 11px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 13px;
  color: #1e293b;
  background: #fff;
  font-family: inherit;
}

.input:focus {
  outline: none;
  border-color: #3b82f6;
}

.pwd-error {
  margin: -4px 0 0;
  font-size: 13px;
  color: #dc2626;
}

.pwd-success {
  margin: -4px 0 0;
  font-size: 13px;
  color: #16a34a;
}

.btn {
  padding: 9px 14px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
}

.btn-primary:hover {
  background: #1d4ed8;
}

.pwd-btn {
  width: 100%;
}

.pwd-footer {
  text-align: center;
  margin-top: 4px;
}

.link-btn {
  color: #2563eb;
  font-size: 13px;
  text-decoration: none;
}
</style>
