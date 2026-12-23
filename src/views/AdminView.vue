<template>
  <!-- 登录校验中 -->
  <div v-if="!authChecked" class="login-screen" />

  <!-- 首次使用：初始化管理员密码 -->
  <div v-else-if="!passwordInitialized" class="login-screen">
    <form class="login-card" @submit.prevent="handleSetupPassword">
      <div class="login-brand">
        <div class="login-brand-left">
          <span class="brand-dot" />
          <h1>{{ t('admin.setupTitle') }}</h1>
        </div>
        <button type="button" class="chip-btn" @click="toggleLocale">{{ t('lang.switch') }}</button>
      </div>
      <p class="login-sub">{{ t('admin.setupSub') }}</p>
      <input
        v-model="setupPassword"
        type="password"
        class="input login-input"
        :placeholder="t('admin.setupPlaceholder')"
        autocomplete="new-password"
        autofocus
      />
      <input
        v-model="setupPasswordConfirm"
        type="password"
        class="input login-input"
        :placeholder="t('admin.setupConfirmPlaceholder')"
        autocomplete="new-password"
      />
      <p v-if="loginError" class="login-error">{{ loginError }}</p>
      <button type="submit" class="btn btn-primary login-btn" :disabled="loggingIn">
        {{ loggingIn ? t('admin.setupSubmitting') : t('admin.setupSubmit') }}
      </button>
      <div class="login-footer">
        <router-link to="/player" class="link-btn">{{ t('admin.backPlayer') }}</router-link>
      </div>
    </form>
  </div>

  <!-- 管理后台登录页 -->
  <div v-else-if="!authenticated" class="login-screen">
    <form class="login-card" @submit.prevent="handleLogin">
      <div class="login-brand">
        <div class="login-brand-left">
          <span class="brand-dot" />
          <h1>{{ t('admin.title') }}</h1>
        </div>
        <button type="button" class="chip-btn" @click="toggleLocale">{{ t('lang.switch') }}</button>
      </div>
      <p class="login-sub">{{ t('admin.loginSub') }}</p>
      <input
        v-model="loginPassword"
        type="password"
        class="input login-input"
        :placeholder="t('admin.loginPlaceholder')"
        autocomplete="current-password"
        autofocus
      />
      <p v-if="loginError" class="login-error">{{ loginError }}</p>
      <button type="submit" class="btn btn-primary login-btn" :disabled="loggingIn">
        {{ loggingIn ? t('admin.loginSubmitting') : t('admin.loginSubmit') }}
      </button>
      <div class="login-footer">
        <router-link to="/player" class="link-btn">{{ t('admin.backPlayer') }}</router-link>
      </div>
    </form>
  </div>

  <div v-else class="admin-layout">
    <!-- 顶部栏 -->
    <header class="topbar">
      <div class="topbar-left">
        <button
          type="button"
          class="topbar-brand-btn"
          :title="t('admin.customLogo')"
          @click="openLogoModal"
        >
          <span
            v-if="brandLogo"
            class="topbar-logo-wrap"
            :class="{ 'is-dark-backdrop': !brandLogoBg }"
          >
            <img :src="brandLogo" alt="Brand Logo" class="topbar-brand-logo" />
          </span>
          <span v-else class="brand-dot" />
          <h1 class="brand-title">{{ t('admin.title') }}</h1>
        </button>
        <span class="brand-stat">
          {{ t('admin.stats', { total: devices.length, online: onlineCount }) }}
        </span>
      </div>
      <div class="topbar-actions">
        <button type="button" class="btn btn-secondary" @click="toggleLocale">
          {{ t('lang.switch') }}
        </button>
        <button type="button" class="btn btn-secondary update-nav-btn" @click="openUpdateModal">
          <span>{{ updateInfo?.currentVersion ? `v${updateInfo.currentVersion}` : t('admin.checkUpdate') }}</span>
          <span v-if="updateInfo?.hasUpdate" class="update-dot" :title="t('admin.newVersionAvailable')" />
        </button>
        <button type="button" class="btn btn-secondary" @click="refreshList">{{ t('admin.refresh') }}</button>
        <button type="button" class="btn btn-primary" @click="showCreateModal = true">{{ t('admin.addScreen') }}</button>
        <button type="button" class="btn btn-secondary" @click="handleLogout">{{ t('admin.logout') }}</button>
      </div>
    </header>

    <div class="admin-body">
      <!-- 左侧设备列表（支持多选批量 & 点击单选） -->
      <aside class="sidebar">
        <div class="sidebar-filter">
          <div ref="groupDropdownRef" class="group-dropdown">
            <button
              type="button"
              class="input select-sm group-trigger"
              :title="selectedGroups.length ? selectedGroups.join(', ') : t('admin.allGroups')"
              @click="groupDropdownOpen = !groupDropdownOpen"
            >
              <span class="group-trigger-text">{{ groupFilterLabel }}</span>
              <span class="group-caret" :class="{ open: groupDropdownOpen }">▾</span>
            </button>

            <div v-if="groupDropdownOpen" class="group-menu">
              <div class="group-menu-head">
                <span>{{ t('admin.filterByGroup') }}</span>
                <button
                  v-if="selectedGroups.length > 0"
                  type="button"
                  class="link-btn"
                  @click="selectedGroups = []"
                >
                  {{ t('common.reset') }}
                </button>
              </div>
              <div v-if="groups.length === 0" class="group-menu-empty">{{ t('admin.noGroups') }}</div>
              <label v-for="g in groups" :key="g" class="group-option">
                <input
                  type="checkbox"
                  class="device-check"
                  :checked="selectedGroups.includes(g)"
                  @change="toggleGroupFilter(g)"
                />
                <span class="group-option-name">{{ g }}</span>
                <span class="group-option-count">{{ groupCountMap[g] || 0 }}</span>
              </label>
            </div>
          </div>

          <div class="sidebar-select-bar">
            <span class="select-count">
              {{ t('admin.selectedCount', { selected: selectedCodes.length, total: devices.length }) }}
            </span>
            <div class="select-bar-ops">
              <button type="button" class="chip-btn" @click="selectAllFiltered">{{ t('admin.selectAll') }}</button>
              <button type="button" class="chip-btn" @click="clearSelection">{{ t('common.clear') }}</button>
            </div>
          </div>
          <div class="sidebar-tip">{{ t('admin.sidebarTip') }}</div>
        </div>

        <div class="device-list">
          <div
            v-for="d in filteredDevices"
            :key="d.code"
            class="device-item"
            :class="{
              active: editMode === 'single' && activeSingleCode === d.code,
              checked: editMode === 'batch' && selectedCodes.includes(d.code),
            }"
            @click="selectSingle(d.code)"
          >
            <div class="device-item-top">
              <input
                type="checkbox"
                class="device-check"
                :checked="selectedCodes.includes(d.code)"
                @click.stop="toggleCheck(d.code)"
              />
              <span class="status-dot" :class="d.online ? 'online' : 'offline'" />
              <span class="device-name">{{ d.name }}</span>
              <span v-if="d.overrideActive" class="badge badge-warn">{{ t('admin.overriding') }}</span>
            </div>
            <div class="device-item-meta">
              <span>{{ d.group }}</span>
              <span>{{ d.code }}</span>
              <span>{{ t('common.itemsCount', { count: d.items.length }) }}</span>
            </div>
          </div>

          <div v-if="filteredDevices.length === 0" class="empty-sidebar">
            {{ t('admin.emptySidebar') }}
          </div>
        </div>
      </aside>

      <!-- 右侧编排区 -->
      <main class="workspace">
        <div v-if="selectedCodes.length === 0" class="empty-workspace">
          {{ t('admin.emptyWorkspace') }}
        </div>

        <!-- ==================== 批量模式（默认） ==================== -->
        <div v-else-if="editMode === 'batch'" class="editor-wrap">
          <section class="card device-header-card">
            <div class="device-header-info">
              <div class="device-title-row">
                <h2>{{ t('batch.title') }}</h2>
                <span class="mode-pill mode-batch">{{ t('batch.selectedPill', { count: selectedCodes.length }) }}</span>
              </div>
              <div class="selected-chips">
                <span v-for="d in selectedDevices" :key="d.code" class="target-chip">
                  <span class="mini-dot" :class="d.online ? 'online' : 'offline'" />
                  {{ d.name }}
                </span>
              </div>
            </div>

            <div class="device-header-btns">
              <button
                v-if="selectedCodes.length === 1"
                type="button"
                class="btn btn-secondary"
                @click="selectSingle(selectedCodes[0])"
              >
                {{ t('batch.editSingle') }}
              </button>
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="saving"
                @click="handleBatchSimple('reload')"
              >
                {{ t('batch.reload') }}
              </button>
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="saving"
                @click="handleBatchReset"
              >
                {{ t('batch.reset') }}
              </button>
              <button
                type="button"
                class="btn btn-primary"
                :disabled="saving"
                @click="handleBatchSaveItems"
              >
                {{ saving ? t('batch.pushing') : t('batch.pushPlaylist', { count: selectedCodes.length }) }}
              </button>
            </div>
          </section>

          <!-- 批量播放列表 -->
          <section class="card">
            <div class="card-head-row">
              <div>
                <h3 class="card-title">{{ t('batch.playlistTitle') }}</h3>
                <p class="card-sub">{{ t('batch.playlistSub') }}</p>
              </div>
              <div class="card-head-actions">
                <select
                  v-if="devices.length > 0"
                  class="input select-sm select-template"
                  @change="loadItemsFromDevice($event)"
                >
                  <option value="">{{ t('batch.loadFromDevice') }}</option>
                  <option v-for="d in devices" :key="d.code" :value="d.code">
                    {{ d.name }} ({{ t('common.itemsCount', { count: d.items.length }) }})
                  </option>
                </select>
                <button type="button" class="btn btn-secondary" @click="openMaterialModal('all')">
                  {{ t('admin.materialLibShort') }}
                </button>
                <button type="button" class="btn btn-secondary" @click="addBatchDefaultItem">
                  {{ t('batch.addDefaultRef') }}
                </button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(batchItems, 'url')">
                  {{ t('batch.addUrl') }}
                </button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(batchItems, 'image')">
                  {{ t('batch.addImage') }}
                </button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(batchItems, 'text')">
                  {{ t('batch.addText') }}
                </button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(batchItems, 'video')">
                  {{ t('batch.addVideo') }}
                </button>
              </div>
            </div>

            <div v-if="batchItems.length === 0" class="empty-items">
              {{ t('batch.emptyItems') }}
            </div>

            <div v-else class="items-stack">
              <div
                v-for="(item, idx) in batchItems"
                :key="item.id"
                class="item-card"
                :class="{ 'item-card-default-ref': item.type === 'deviceDefault' }"
              >
                <div class="item-card-head">
                  <span class="item-index">#{{ idx + 1 }}</span>
                  <select
                    :value="item.type"
                    class="input select-type"
                    @change="changeBatchItemType(idx, ($event.target as HTMLSelectElement).value as BatchPlayItem['type'])"
                  >
                    <option value="deviceDefault">{{ t('type.deviceDefault') }}</option>
                    <option value="url">{{ t('type.url') }}</option>
                    <option value="image">{{ t('type.image') }}</option>
                    <option value="text">{{ t('type.text') }}</option>
                    <option value="video">{{ t('type.video') }}</option>
                  </select>

                  <label v-if="batchItems.length > 1" class="duration-inline">
                    {{ t('common.stay') }}
                    <input v-model.number="item.durationSec" type="number" min="3" class="input input-num" />
                    {{ t('common.seconds') }}
                  </label>

                  <div class="item-card-ops">
                    <button
                      v-if="item.type !== 'deviceDefault'"
                      type="button"
                      class="icon-btn"
                      :title="t('batch.quickPickTitle')"
                      @click="openMaterialForItem(item)"
                    >
                      {{ t('batch.quickPick') }}
                    </button>
                    <button
                      v-if="item.type !== 'deviceDefault'"
                      type="button"
                      class="icon-btn"
                      :class="{ 'is-override-active': countItemOverrides(item) > 0 || expandedOverrideIds[item.id] }"
                      :title="t('batch.overrideTitle')"
                      @click="toggleBatchItemOverridePanel(item.id)"
                    >
                      {{ countItemOverrides(item) > 0 ? t('batch.overriddenCount', { count: countItemOverrides(item) }) : t('batch.overrideBtn') }}
                    </button>
                    <button
                      v-if="item.type !== 'deviceDefault'"
                      type="button"
                      class="icon-btn"
                      :title="t('batch.bookmarkTitle')"
                      @click="saveItemToMaterials(item as PlayItem)"
                    >
                      {{ t('batch.bookmark') }}
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      :disabled="idx === 0"
                      @click="moveItemIn(batchItems, idx, -1)"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      :disabled="idx === batchItems.length - 1"
                      @click="moveItemIn(batchItems, idx, 1)"
                    >
                      ↓
                    </button>
                    <button type="button" class="icon-btn danger" @click="removeItemIn(batchItems, idx)">
                      {{ t('common.delete') }}
                    </button>
                  </div>
                </div>

                <!-- 方案 1：引用各屏默认内容 -->
                <div v-if="item.type === 'deviceDefault'" class="default-ref-body">
                  <div class="default-ref-summary">
                    {{ t('batch.defaultRefSummary', { configured: selectedDevicesWithDefaultCount, total: selectedDevices.length }) }}
                  </div>
                  <div class="default-ref-chips">
                    <span
                      v-for="d in selectedDevices"
                      :key="d.code"
                      class="default-ref-chip"
                      :class="d.defaultItem ? 'has-default' : 'no-default'"
                    >
                      {{ d.name }}: {{ d.defaultItem ? materialTypeLabel(d.defaultItem.type) : t('batch.notSet') }}
                    </span>
                  </div>
                </div>

                <!-- URL -->
                <div v-else-if="item.type === 'url'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.urlBatch') }}</span>
                    <input
                      v-model="item.url"
                      type="text"
                      class="input"
                      placeholder="https://example.com/dashboard"
                    />
                  </label>
                </div>

                <!-- Image -->
                <div v-else-if="item.type === 'image'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.imageUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="item.url" type="text" class="input" placeholder="/uploads/xxx.jpg or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadImage') }}
                        <input type="file" accept="image/*" hidden @change="onUpload($event, item)" />
                      </label>
                    </div>
                    <span class="field-hint">{{ t('field.imageUrlHint') }}</span>
                  </label>
                  <label class="field">
                    <span>{{ t('field.fit') }}</span>
                    <select v-model="item.fit" class="input">
                      <option value="cover">{{ t('fit.cover') }}</option>
                      <option value="contain">{{ t('fit.contain') }}</option>
                    </select>
                  </label>
                  <div v-if="item.url" class="thumb-wrap">
                    <img :src="item.url" alt="" class="thumb-img" />
                  </div>
                </div>

                <!-- Video -->
                <div v-else-if="item.type === 'video'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.videoUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="item.url" type="text" class="input" placeholder="/uploads/xxx.mp4 or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadVideo') }}
                        <input type="file" accept="video/*" hidden @change="onUpload($event, item)" />
                      </label>
                    </div>
                  </label>
                </div>

                <!-- Text -->
                <div v-else class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.title') }}</span>
                    <textarea v-model="item.title" rows="2" class="input" :placeholder="t('field.titlePlaceholder')" />
                  </label>
                  <label class="field field-full">
                    <span>{{ t('field.subtitle') }}</span>
                    <input v-model="item.subtitle" type="text" class="input" :placeholder="t('field.subtitlePlaceholder')" />
                  </label>
                  <label class="field">
                    <span>{{ t('field.theme') }}</span>
                    <select v-model="item.theme" class="input">
                      <option v-for="(_preset, key) in TEXT_THEME_PRESETS" :key="key" :value="key">
                        {{ getThemeLabel(key) }}
                      </option>
                    </select>
                  </label>
                  <label class="field">
                    <span>{{ t('field.bgImage') }}</span>
                    <div class="upload-row">
                      <input v-model="item.bgImage" type="text" class="input" :placeholder="t('field.bgImagePlaceholder')" />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.upload') }}
                        <input type="file" accept="image/*" hidden @change="onUploadBg($event, item)" />
                      </label>
                    </div>
                  </label>
                </div>

                <!-- 方案 2：按屏单独覆写面板 -->
                <div
                  v-if="item.type !== 'deviceDefault' && expandedOverrideIds[item.id]"
                  class="per-device-panel"
                >
                  <div class="per-device-head">
                    <span>{{ t('batch.perDeviceHead') }}</span>
                    <button
                      v-if="countItemOverrides(item) > 0"
                      type="button"
                      class="link-btn"
                      @click="item.perDeviceOverrides = {}"
                    >
                      {{ t('batch.clearAllOverrides') }}
                    </button>
                  </div>
                  <div class="per-device-list">
                    <div v-for="d in selectedDevices" :key="d.code" class="per-device-row">
                      <div class="per-device-label" :title="`${d.name} (${d.code})`">
                        <span class="per-device-name">{{ d.name }}</span>
                        <span class="per-device-code">{{ d.code }}</span>
                      </div>

                      <div v-if="item.type === 'text'" class="per-device-inputs per-device-text-inputs">
                        <input
                          :value="getDeviceOverrideField(item, d.code, 'title')"
                          type="text"
                          class="input"
                          :placeholder="t('batch.overrideTitlePlaceholder')"
                          @input="setDeviceOverrideField(item, d.code, 'title', ($event.target as HTMLInputElement).value)"
                        />
                        <input
                          :value="getDeviceOverrideField(item, d.code, 'subtitle')"
                          type="text"
                          class="input"
                          :placeholder="t('batch.overrideSubPlaceholder')"
                          @input="setDeviceOverrideField(item, d.code, 'subtitle', ($event.target as HTMLInputElement).value)"
                        />
                      </div>

                      <div v-else class="per-device-inputs">
                        <input
                          :value="getDeviceOverrideField(item, d.code, 'url')"
                          type="text"
                          class="input"
                          :placeholder="
                            item.type === 'url'
                              ? t('batch.overrideUrlPlaceholder')
                              : item.type === 'image'
                                ? t('batch.overrideImgPlaceholder')
                                : t('batch.overrideVidPlaceholder')
                          "
                          @input="setDeviceOverrideField(item, d.code, 'url', ($event.target as HTMLInputElement).value)"
                        />
                        <label
                          v-if="item.type === 'image' || item.type === 'video'"
                          class="btn btn-secondary upload-btn per-device-upload"
                        >
                          {{ t('common.upload') }}
                          <input
                            type="file"
                            :accept="item.type === 'image' ? 'image/*' : 'video/*'"
                            hidden
                            @change="onUploadPerDeviceOverride($event, item, d.code)"
                          />
                        </label>
                      </div>

                      <button
                        v-if="hasDeviceOverride(item, d.code)"
                        type="button"
                        class="icon-btn danger"
                        @click="clearDeviceOverride(item, d.code)"
                      >
                        {{ t('common.clear') }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- 批量临时插播 -->
          <section class="card" :class="{ 'card-highlight': showBatchOverride }">
            <div class="card-head-row">
              <div>
                <h3 class="card-title">{{ t('batchOverride.title') }}</h3>
                <p class="card-sub">{{ t('batchOverride.sub') }}</p>
              </div>
              <div class="card-head-actions">
                <button
                  type="button"
                  class="btn btn-secondary"
                  :disabled="saving"
                  @click="handleBatchSimple('clearOverride')"
                >
                  {{ t('batchOverride.clear') }}
                </button>
                <button
                  v-if="!showBatchOverride"
                  type="button"
                  class="btn btn-warning"
                  @click="openBatchOverride"
                >
                  {{ t('batchOverride.edit') }}
                </button>
                <template v-else>
                  <button
                    type="button"
                    class="btn btn-secondary"
                    @click="closeBatchOverride"
                  >
                    {{ t('batchOverride.cancelEdit') }}
                  </button>
                  <button
                    type="button"
                    class="btn btn-warning"
                    :disabled="saving"
                    @click="handleBatchSetOverride"
                  >
                    {{ t('batchOverride.push', { count: selectedCodes.length }) }}
                  </button>
                </template>
              </div>
            </div>

            <div v-if="showBatchOverride" class="override-editor">
              <div class="expire-row">
                <span class="expire-label">{{ t('single.autoRestore') }}</span>
                <input v-model="batchExpireLocal" type="datetime-local" class="input input-sm" />
                <button type="button" class="chip-btn" @click="setBatchExpireOffset(30)">{{ t('single.in30m') }}</button>
                <button type="button" class="chip-btn" @click="setBatchExpireOffset(60)">{{ t('single.in1h') }}</button>
                <button type="button" class="chip-btn" @click="setBatchExpireOffset(120)">{{ t('single.in2h') }}</button>
                <button type="button" class="chip-btn" @click="batchExpireLocal = ''">{{ t('single.noAutoRestore') }}</button>
              </div>

              <div class="item-card">
                <div class="item-card-head">
                  <select
                    :value="batchOverride.type"
                    class="input select-type"
                    @change="batchOverride = createEmptyItem(($event.target as HTMLSelectElement).value as PlayItemType)"
                  >
                    <option value="text">{{ t('type.text') }}</option>
                    <option value="image">{{ t('type.image') }}</option>
                    <option value="url">{{ t('type.url') }}</option>
                    <option value="video">{{ t('type.video') }}</option>
                  </select>
                </div>

                <div v-if="batchOverride.type === 'url'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.url') }}</span>
                    <input v-model="batchOverride.url" type="text" class="input" placeholder="https://..." />
                  </label>
                </div>

                <div v-else-if="batchOverride.type === 'image'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.imageUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="batchOverride.url" type="text" class="input" placeholder="/uploads/xxx.jpg or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadImage') }}
                        <input type="file" accept="image/*" hidden @change="onUpload($event, batchOverride)" />
                      </label>
                    </div>
                    <span class="field-hint">{{ t('field.imageUrlHint') }}</span>
                  </label>
                  <label class="field">
                    <span>{{ t('field.fit') }}</span>
                    <select v-model="batchOverride.fit" class="input">
                      <option value="cover">{{ t('fit.cover') }}</option>
                      <option value="contain">{{ t('fit.contain') }}</option>
                    </select>
                  </label>
                </div>

                <div v-else-if="batchOverride.type === 'video'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.videoUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="batchOverride.url" type="text" class="input" placeholder="/uploads/xxx.mp4 or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadVideo') }}
                        <input type="file" accept="video/*" hidden @change="onUpload($event, batchOverride)" />
                      </label>
                    </div>
                  </label>
                </div>

                <div v-else class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.title') }}</span>
                    <textarea v-model="batchOverride.title" rows="2" class="input" :placeholder="t('field.titlePlaceholder')" />
                  </label>
                  <label class="field field-full">
                    <span>{{ t('field.subtitle') }}</span>
                    <input v-model="batchOverride.subtitle" type="text" class="input" :placeholder="t('field.subtitlePlaceholder')" />
                  </label>
                  <label class="field">
                    <span>{{ t('field.theme') }}</span>
                    <select v-model="batchOverride.theme" class="input">
                      <option v-for="(_preset, key) in TEXT_THEME_PRESETS" :key="key" :value="key">
                        {{ getThemeLabel(key) }}
                      </option>
                    </select>
                  </label>
                  <label class="field">
                    <span>{{ t('field.bgImage') }}</span>
                    <div class="upload-row">
                      <input v-model="batchOverride.bgImage" type="text" class="input" :placeholder="t('field.bgImagePlaceholder')" />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.upload') }}
                        <input type="file" accept="image/*" hidden @change="onUploadBg($event, batchOverride)" />
                      </label>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </section>

          <!-- 批量底部跑马灯 -->
          <section class="card">
            <div class="card-head-row" style="margin-bottom: 10px">
              <div>
                <h3 class="card-title">{{ t('batchMarquee.title') }}</h3>
                <p class="card-sub">{{ t('batchMarquee.sub') }}</p>
              </div>
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="saving"
                @click="handleBatchMarquee"
              >
                {{ t('batchMarquee.update', { count: selectedCodes.length }) }}
              </button>
            </div>
            <input
              v-model="batchMarquee"
              type="text"
              class="input"
              :placeholder="t('batchMarquee.placeholder')"
            />
          </section>
        </div>

        <!-- ==================== 单选编辑模式 ==================== -->
        <div v-else-if="draft" class="editor-wrap">
          <!-- 设备操作条 -->
          <section class="card device-header-card">
            <div class="device-header-info">
              <div class="device-title-row">
                <h2>{{ draft.name || draft.code }}</h2>
                <span class="code-chip">{{ draft.code }}</span>
                <span class="status-pill" :class="selectedDevice?.online ? 'is-on' : 'is-off'">
                  {{ selectedDevice?.online ? t('common.online') : t('common.offline') }}
                </span>
                <span class="mode-pill mode-single">{{ t('single.modePill') }}</span>
              </div>
              <div class="player-url-row">
                {{ t('single.playerUrl') }}<code>{{ getPlayerUrl(draft.code) }}</code>
                <button type="button" class="link-btn" @click="copyPlayerUrl(draft.code)">{{ t('common.copy') }}</button>
                <button
                  type="button"
                  class="link-btn"
                  @click="openQrModal(draft.code, draft.name || draft.code)"
                >
                  {{ t('single.qrCode') }}
                </button>
                <a :href="getPlayerUrl(draft.code)" target="_blank" class="link-btn">{{ t('common.openNewTab') }}</a>
              </div>
            </div>

            <div class="device-header-btns">
              <button type="button" class="btn btn-secondary" @click="enterBatchMode">
                {{ t('single.batchMode') }}
              </button>
              <button type="button" class="btn btn-secondary" @click="handleReload(draft.code)">
                {{ t('single.reload') }}
              </button>
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="saving"
                @click="handleReset(draft.code)"
              >
                {{ t('single.reset') }}
              </button>
              <button type="button" class="btn btn-danger-ghost" @click="handleDelete(draft.code)">
                {{ t('common.delete') }}
              </button>
              <button
                type="button"
                class="btn btn-primary"
                :disabled="saving"
                @click="handleSave"
              >
                {{ saving ? t('batch.pushing') : t('single.savePush') }}
              </button>
            </div>
          </section>

          <!-- 基本信息 + 跑马灯 -->
          <section class="card">
            <h3 class="card-title">{{ t('single.basicTitle') }}</h3>
            <div class="form-grid">
              <label class="field">
                <span>{{ t('single.screenName') }}</span>
                <input v-model="draft.name" type="text" class="input" :placeholder="t('single.screenNamePlaceholder')" />
              </label>
              <label class="field">
                <span>{{ t('single.group') }}</span>
                <input v-model="draft.group" type="text" class="input" :placeholder="t('single.groupPlaceholder')" />
              </label>
              <label class="field field-full">
                <span>{{ t('single.marqueeLabel') }}</span>
                <input
                  v-model="draft.marqueeText"
                  type="text"
                  class="input"
                  :placeholder="t('batchMarquee.placeholder')"
                />
              </label>

              <!-- 默认展示内容（支持全部类型 + 素材库选择） -->
              <div class="field field-full default-item-section">
                <div class="default-item-head">
                  <div>
                    <span class="default-item-label">{{ t('single.defaultContent') }}</span>
                    <span class="default-item-hint">{{ t('single.defaultHint') }}</span>
                  </div>
                  <div class="default-item-actions">
                    <button
                      type="button"
                      class="chip-btn"
                      @click="openMaterialModal('all', 'singleDefault')"
                    >
                      {{ draft.defaultItem ? t('single.replaceFromLib') : t('single.pickFromLib') }}
                    </button>
                    <template v-if="!draft.defaultItem">
                      <button type="button" class="chip-btn" @click="setSingleDefaultType('url')">+ {{ t('type.short.url') }}</button>
                      <button type="button" class="chip-btn" @click="setSingleDefaultType('image')">+ {{ t('type.short.image') }}</button>
                      <button type="button" class="chip-btn" @click="setSingleDefaultType('text')">+ {{ t('type.short.text') }}</button>
                      <button type="button" class="chip-btn" @click="setSingleDefaultType('video')">+ {{ t('type.short.video') }}</button>
                    </template>
                    <button
                      v-else
                      type="button"
                      class="chip-btn chip-danger"
                      @click="draft.defaultItem = null"
                    >
                      {{ t('single.clearDefault') }}
                    </button>
                  </div>
                </div>

                <div v-if="draft.defaultItem" class="item-card" style="margin-top: 6px">
                  <div class="item-card-head">
                    <select
                      :value="draft.defaultItem.type"
                      class="input select-type"
                      @change="setSingleDefaultType(($event.target as HTMLSelectElement).value as PlayItemType)"
                    >
                      <option value="url">{{ t('type.url') }}</option>
                      <option value="image">{{ t('type.image') }}</option>
                      <option value="text">{{ t('type.text') }}</option>
                      <option value="video">{{ t('type.video') }}</option>
                    </select>
                  </div>

                  <div v-if="draft.defaultItem.type === 'url'" class="item-fields">
                    <label class="field field-full">
                      <span>{{ t('field.url') }}</span>
                      <input
                        v-model="draft.defaultItem.url"
                        type="text"
                        class="input"
                        placeholder="https://example.com/dashboard"
                      />
                    </label>
                  </div>

                  <div v-else-if="draft.defaultItem.type === 'image'" class="item-fields">
                    <label class="field field-full">
                      <span>{{ t('field.imageUrl') }}</span>
                      <div class="upload-row">
                        <input v-model="draft.defaultItem.url" type="text" class="input" placeholder="/uploads/xxx.jpg or https://..." />
                        <label class="btn btn-secondary upload-btn">
                          {{ t('common.uploadImage') }}
                          <input type="file" accept="image/*" hidden @change="onUpload($event, draft.defaultItem)" />
                        </label>
                      </div>
                      <span class="field-hint">{{ t('field.imageUrlHint') }}</span>
                    </label>
                    <label class="field">
                      <span>{{ t('field.fit') }}</span>
                      <select v-model="draft.defaultItem.fit" class="input">
                        <option value="cover">{{ t('fit.cover') }}</option>
                        <option value="contain">{{ t('fit.contain') }}</option>
                      </select>
                    </label>
                    <div v-if="draft.defaultItem.url" class="thumb-wrap">
                      <img :src="draft.defaultItem.url" alt="" class="thumb-img" />
                    </div>
                  </div>

                  <div v-else-if="draft.defaultItem.type === 'video'" class="item-fields">
                    <label class="field field-full">
                      <span>{{ t('field.videoUrl') }}</span>
                      <div class="upload-row">
                        <input v-model="draft.defaultItem.url" type="text" class="input" placeholder="/uploads/xxx.mp4 or https://..." />
                        <label class="btn btn-secondary upload-btn">
                          {{ t('common.uploadVideo') }}
                          <input type="file" accept="video/*" hidden @change="onUpload($event, draft.defaultItem)" />
                        </label>
                      </div>
                    </label>
                  </div>

                  <div v-else class="item-fields">
                    <label class="field field-full">
                      <span>{{ t('field.title') }}</span>
                      <textarea v-model="draft.defaultItem.title" rows="2" class="input" :placeholder="t('field.titlePlaceholder')" />
                    </label>
                    <label class="field field-full">
                      <span>{{ t('field.subtitle') }}</span>
                      <input v-model="draft.defaultItem.subtitle" type="text" class="input" :placeholder="t('field.subtitlePlaceholder')" />
                    </label>
                    <label class="field">
                      <span>{{ t('field.theme') }}</span>
                      <select v-model="draft.defaultItem.theme" class="input">
                        <option v-for="(_preset, key) in TEXT_THEME_PRESETS" :key="key" :value="key">
                          {{ getThemeLabel(key) }}
                        </option>
                      </select>
                    </label>
                    <label class="field">
                      <span>{{ t('field.bgImage') }}</span>
                      <div class="upload-row">
                        <input v-model="draft.defaultItem.bgImage" type="text" class="input" :placeholder="t('field.bgImagePlaceholder')" />
                        <label class="btn btn-secondary upload-btn">
                          {{ t('common.upload') }}
                          <input type="file" accept="image/*" hidden @change="onUploadBg($event, draft.defaultItem)" />
                        </label>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- 临时插播 -->
          <section class="card" :class="{ 'card-highlight': Boolean(draft.overrideItem) }">
            <div class="card-head-row">
              <div>
                <h3 class="card-title">{{ t('single.overrideTitle') }}</h3>
                <p class="card-sub">{{ t('single.overrideSub') }}</p>
              </div>
              <div class="card-head-actions">
                <button
                  v-if="!draft.overrideItem"
                  type="button"
                  class="btn btn-warning"
                  @click="enableOverride"
                >
                  {{ t('single.enableOverride') }}
                </button>
                <button
                  v-else
                  type="button"
                  class="btn btn-secondary"
                  @click="clearOverride"
                >
                  {{ t('single.clearOverride') }}
                </button>
              </div>
            </div>

            <div v-if="draft.overrideItem" class="override-editor">
              <div class="expire-row">
                <span class="expire-label">{{ t('single.autoRestore') }}</span>
                <input v-model="overrideExpireLocal" type="datetime-local" class="input input-sm" />
                <button type="button" class="chip-btn" @click="setExpireOffset(30)">{{ t('single.in30m') }}</button>
                <button type="button" class="chip-btn" @click="setExpireOffset(60)">{{ t('single.in1h') }}</button>
                <button type="button" class="chip-btn" @click="setExpireOffset(120)">{{ t('single.in2h') }}</button>
                <button type="button" class="chip-btn" @click="setExpireToday18">{{ t('single.today18') }}</button>
                <button type="button" class="chip-btn" @click="overrideExpireLocal = ''">{{ t('single.noAutoRestore') }}</button>
              </div>

              <div class="item-card">
                <div class="item-card-head">
                  <select
                    :value="draft.overrideItem.type"
                    class="input select-type"
                    @change="changeOverrideType(($event.target as HTMLSelectElement).value as PlayItemType)"
                  >
                    <option value="text">{{ t('type.text') }}</option>
                    <option value="image">{{ t('type.image') }}</option>
                    <option value="url">{{ t('type.url') }}</option>
                    <option value="video">{{ t('type.video') }}</option>
                  </select>
                </div>

                <div v-if="draft.overrideItem.type === 'url'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.url') }}</span>
                    <input
                      v-model="draft.overrideItem.url"
                      type="text"
                      class="input"
                      placeholder="https://example.com/dashboard"
                    />
                  </label>
                </div>

                <div v-else-if="draft.overrideItem.type === 'image'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.imageUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="draft.overrideItem.url" type="text" class="input" placeholder="/uploads/xxx.jpg or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadImage') }}
                        <input type="file" accept="image/*" hidden @change="onUpload($event, draft.overrideItem)" />
                      </label>
                    </div>
                    <span class="field-hint">{{ t('field.imageUrlHint') }}</span>
                  </label>
                  <label class="field">
                    <span>{{ t('field.fit') }}</span>
                    <select v-model="draft.overrideItem.fit" class="input">
                      <option value="cover">{{ t('fit.cover') }}</option>
                      <option value="contain">{{ t('fit.contain') }}</option>
                    </select>
                  </label>
                </div>

                <div v-else-if="draft.overrideItem.type === 'video'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.videoUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="draft.overrideItem.url" type="text" class="input" placeholder="/uploads/xxx.mp4 or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadVideo') }}
                        <input type="file" accept="video/*" hidden @change="onUpload($event, draft.overrideItem)" />
                      </label>
                    </div>
                  </label>
                </div>

                <div v-else class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.title') }}</span>
                    <textarea v-model="draft.overrideItem.title" rows="2" class="input" :placeholder="t('field.titlePlaceholder')" />
                  </label>
                  <label class="field field-full">
                    <span>{{ t('field.subtitle') }}</span>
                    <input v-model="draft.overrideItem.subtitle" type="text" class="input" :placeholder="t('field.subtitlePlaceholder')" />
                  </label>
                  <label class="field">
                    <span>{{ t('field.theme') }}</span>
                    <select v-model="draft.overrideItem.theme" class="input">
                      <option v-for="(_preset, key) in TEXT_THEME_PRESETS" :key="key" :value="key">
                        {{ getThemeLabel(key) }}
                      </option>
                    </select>
                  </label>
                  <label class="field">
                    <span>{{ t('field.bgImage') }}</span>
                    <div class="upload-row">
                      <input v-model="draft.overrideItem.bgImage" type="text" class="input" :placeholder="t('field.bgImagePlaceholder')" />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.upload') }}
                        <input type="file" accept="image/*" hidden @change="onUploadBg($event, draft.overrideItem)" />
                      </label>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </section>

          <!-- 默认播放列表 -->
          <section class="card">
            <div class="card-head-row">
              <div>
                <h3 class="card-title">{{ t('single.playlistTitle') }}</h3>
                <p class="card-sub">{{ t('single.playlistSub') }}</p>
              </div>
              <div class="card-head-actions">
                <button type="button" class="btn btn-secondary" @click="openMaterialModal('all')">{{ t('admin.materialLibShort') }}</button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(draft.items, 'url')">{{ t('batch.addUrl') }}</button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(draft.items, 'image')">{{ t('batch.addImage') }}</button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(draft.items, 'text')">{{ t('batch.addText') }}</button>
                <button type="button" class="btn btn-secondary" @click="addItemTo(draft.items, 'video')">{{ t('batch.addVideo') }}</button>
              </div>
            </div>

            <div v-if="draft.items.length === 0" class="empty-items">
              {{ t('single.emptyItems') }}
            </div>

            <div v-else class="items-stack">
              <div v-for="(item, idx) in draft.items" :key="item.id" class="item-card">
                <div class="item-card-head">
                  <span class="item-index">#{{ idx + 1 }}</span>
                  <select
                    :value="item.type"
                    class="input select-type"
                    @change="changeItemTypeIn(draft.items, idx, ($event.target as HTMLSelectElement).value as PlayItemType)"
                  >
                    <option value="url">{{ t('type.url') }}</option>
                    <option value="image">{{ t('type.image') }}</option>
                    <option value="text">{{ t('type.text') }}</option>
                    <option value="video">{{ t('type.video') }}</option>
                  </select>

                  <label v-if="draft.items.length > 1" class="duration-inline">
                    {{ t('common.stay') }}
                    <input v-model.number="item.durationSec" type="number" min="3" class="input input-num" />
                    {{ t('common.seconds') }}
                  </label>

                  <div class="item-card-ops">
                    <button
                      type="button"
                      class="icon-btn"
                      :title="t('batch.quickPickTitle')"
                      @click="openMaterialForItem(item)"
                    >
                      {{ t('batch.quickPick') }}
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      :title="t('batch.bookmarkTitle')"
                      @click="saveItemToMaterials(item)"
                    >
                      {{ t('batch.bookmark') }}
                    </button>
                    <button type="button" class="icon-btn" :disabled="idx === 0" @click="moveItemIn(draft.items, idx, -1)">↑</button>
                    <button
                      type="button"
                      class="icon-btn"
                      :disabled="idx === draft.items.length - 1"
                      @click="moveItemIn(draft.items, idx, 1)"
                    >
                      ↓
                    </button>
                    <button type="button" class="icon-btn danger" @click="removeItemIn(draft.items, idx)">{{ t('common.delete') }}</button>
                  </div>
                </div>

                <!-- URL -->
                <div v-if="item.type === 'url'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.url') }}</span>
                    <input
                      v-model="item.url"
                      type="text"
                      class="input"
                      placeholder="https://example.com/dashboard"
                    />
                  </label>
                </div>

                <!-- Image -->
                <div v-else-if="item.type === 'image'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.imageUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="item.url" type="text" class="input" placeholder="/uploads/xxx.jpg or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadImage') }}
                        <input type="file" accept="image/*" hidden @change="onUpload($event, item)" />
                      </label>
                    </div>
                    <span class="field-hint">{{ t('field.imageUrlHint') }}</span>
                  </label>
                  <label class="field">
                    <span>{{ t('field.fit') }}</span>
                    <select v-model="item.fit" class="input">
                      <option value="cover">{{ t('fit.cover') }}</option>
                      <option value="contain">{{ t('fit.contain') }}</option>
                    </select>
                  </label>
                  <div v-if="item.url" class="thumb-wrap">
                    <img :src="item.url" alt="" class="thumb-img" />
                  </div>
                </div>

                <!-- Video -->
                <div v-else-if="item.type === 'video'" class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.videoUrl') }}</span>
                    <div class="upload-row">
                      <input v-model="item.url" type="text" class="input" placeholder="/uploads/xxx.mp4 or https://..." />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.uploadVideo') }}
                        <input type="file" accept="video/*" hidden @change="onUpload($event, item)" />
                      </label>
                    </div>
                  </label>
                </div>

                <!-- Text -->
                <div v-else class="item-fields">
                  <label class="field field-full">
                    <span>{{ t('field.title') }}</span>
                    <textarea v-model="item.title" rows="2" class="input" :placeholder="t('field.titlePlaceholder')" />
                  </label>
                  <label class="field field-full">
                    <span>{{ t('field.subtitle') }}</span>
                    <input v-model="item.subtitle" type="text" class="input" :placeholder="t('field.subtitlePlaceholder')" />
                  </label>
                  <label class="field">
                    <span>{{ t('field.theme') }}</span>
                    <select v-model="item.theme" class="input">
                      <option v-for="(_preset, key) in TEXT_THEME_PRESETS" :key="key" :value="key">
                        {{ getThemeLabel(key) }}
                      </option>
                    </select>
                  </label>
                  <label class="field">
                    <span>{{ t('field.bgImage') }}</span>
                    <div class="upload-row">
                      <input v-model="item.bgImage" type="text" class="input" :placeholder="t('field.bgImagePlaceholder')" />
                      <label class="btn btn-secondary upload-btn">
                        {{ t('common.upload') }}
                        <input type="file" accept="image/*" hidden @change="onUploadBg($event, item)" />
                      </label>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>

    <!-- 本地常用播放素材管理弹窗 -->
    <div v-if="showMaterialModal" class="modal-mask modal-mask-top" @click.self="showMaterialModal = false">
      <div class="modal-card modal-materials">
        <div class="material-modal-head">
          <div>
            <h3>{{ t('mat.title') }}</h3>
            <p class="card-sub">
              {{
                materialPickTarget === 'playlist'
                  ? t('mat.subPlaylist')
                  : materialPickTarget === 'replaceItem'
                    ? t('mat.subReplace')
                    : t('mat.subDefault')
              }}
            </p>
          </div>
          <div class="material-head-ops">
            <button
              type="button"
              class="btn btn-primary"
              @click="showAddMaterialForm = !showAddMaterialForm"
            >
              {{ showAddMaterialForm ? t('mat.hideForm') : t('mat.addToggle') }}
            </button>
            <button type="button" class="btn btn-secondary" @click="showMaterialModal = false">{{ t('common.close') }}</button>
          </div>
        </div>

        <!-- 手动添加素材表单 -->
        <div v-if="showAddMaterialForm" class="material-add-box">
          <div class="form-grid" style="margin-top: 0">
            <label class="field">
              <span>{{ t('mat.type') }}</span>
              <select
                :value="newMaterial.type"
                class="input"
                @change="changeNewMaterialType(($event.target as HTMLSelectElement).value as PlayItemType)"
              >
                <option value="url">{{ t('type.url') }}</option>
                <option value="image">{{ t('type.image') }}</option>
                <option value="text">{{ t('type.text') }}</option>
                <option value="video">{{ t('type.video') }}</option>
              </select>
            </label>
            <label class="field">
              <span>{{ t('mat.name') }}</span>
              <input v-model="newMaterialName" type="text" class="input" :placeholder="t('mat.namePlaceholder')" />
            </label>

            <template v-if="newMaterial.type === 'url'">
              <label class="field field-full">
                <span>{{ t('field.url') }}</span>
                <input v-model="newMaterial.url" type="text" class="input" placeholder="https://..." />
              </label>
            </template>

            <template v-else-if="newMaterial.type === 'image'">
              <label class="field field-full">
                <span>{{ t('field.imageUrl') }}</span>
                <div class="upload-row">
                  <input v-model="newMaterial.url" type="text" class="input" placeholder="/uploads/xxx.jpg or https://..." />
                  <label class="btn btn-secondary upload-btn">
                    {{ t('common.uploadImage') }}
                    <input type="file" accept="image/*" hidden @change="onUpload($event, newMaterial)" />
                  </label>
                </div>
                <span class="field-hint">{{ t('field.imageUrlHint') }}</span>
              </label>
              <label class="field">
                <span>{{ t('field.fit') }}</span>
                <select v-model="newMaterial.fit" class="input">
                  <option value="cover">{{ t('fit.cover') }}</option>
                  <option value="contain">{{ t('fit.contain') }}</option>
                </select>
              </label>
            </template>

            <template v-else-if="newMaterial.type === 'video'">
              <label class="field field-full">
                <span>{{ t('field.videoUrl') }}</span>
                <div class="upload-row">
                  <input v-model="newMaterial.url" type="text" class="input" placeholder="/uploads/xxx.mp4 or https://..." />
                  <label class="btn btn-secondary upload-btn">
                    {{ t('common.uploadVideo') }}
                    <input type="file" accept="video/*" hidden @change="onUpload($event, newMaterial)" />
                  </label>
                </div>
              </label>
            </template>

            <template v-else>
              <label class="field field-full">
                <span>{{ t('field.title') }}</span>
                <textarea v-model="newMaterial.title" rows="2" class="input" :placeholder="t('field.titlePlaceholder')" />
              </label>
              <label class="field">
                <span>{{ t('field.subtitle') }}</span>
                <input v-model="newMaterial.subtitle" type="text" class="input" :placeholder="t('field.subtitlePlaceholder')" />
              </label>
              <label class="field">
                <span>{{ t('field.theme') }}</span>
                <select v-model="newMaterial.theme" class="input">
                  <option v-for="(_preset, key) in TEXT_THEME_PRESETS" :key="key" :value="key">
                    {{ getThemeLabel(key) }}
                  </option>
                </select>
              </label>
            </template>
          </div>
          <div class="material-add-actions">
            <button type="button" class="btn btn-secondary" @click="showAddMaterialForm = false">{{ t('common.cancel') }}</button>
            <button type="button" class="btn btn-primary" @click="handleCreateMaterial">{{ t('mat.saveBtn') }}</button>
          </div>
        </div>

        <!-- 筛选条 -->
        <div class="material-filter-bar">
          <div class="material-tabs">
            <button
              v-for="tab in materialTypeTabs"
              :key="tab.value"
              type="button"
              class="chip-btn"
              :class="{ 'is-active': materialTypeFilter === tab.value }"
              @click="materialTypeFilter = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>
          <select v-model="materialSourceFilter" class="input select-sm material-source-select">
            <option value="all">{{ t('mat.sourceAll') }}</option>
            <option value="manual">{{ t('mat.sourceManual') }}</option>
            <option value="recent">{{ t('mat.sourceRecent') }}</option>
          </select>
        </div>

        <!-- 素材列表 -->
        <div v-if="filteredMaterials.length === 0" class="empty-items" style="margin-top: 12px">
          {{ t('mat.empty') }}
        </div>

        <div v-else class="material-grid">
          <div v-for="m in filteredMaterials" :key="m.id" class="material-card">
            <div class="material-thumb">
              <img v-if="m.type === 'image' && m.url" :src="m.url" alt="" class="material-thumb-img" />
              <div
                v-else-if="m.type === 'text'"
                class="material-thumb-text"
                :style="resolveTextStageStyle(m)"
              >
                <span :style="{ color: resolveTextColor(m) }">{{ m.title || t('player.welcomeFallback') }}</span>
              </div>
              <div v-else class="material-thumb-badge">
                {{ t(`type.${m.type}`) }}
              </div>
            </div>

            <div class="material-info">
              <div class="material-name-row">
                <span class="material-type-pill">{{ materialTypeLabel(m.type) }}</span>
                <span class="material-source-pill" :class="m.source">
                  {{ m.source === 'manual' ? t('mat.sourceTagManual') : t('mat.sourceTagRecent') }}
                </span>
                <span class="material-name" :title="m.name">{{ m.name }}</span>
              </div>
              <div class="material-sub" :title="m.url || m.subtitle || m.title || ''">
                {{ m.type === 'text' ? m.subtitle || m.title || t('type.text') : m.url }}
              </div>
            </div>

            <div class="material-card-ops">
              <button
                type="button"
                class="btn btn-primary material-use-btn"
                :disabled="materialPickTarget === 'playlist' && selectedCodes.length === 0"
                @click="applyMaterialToTarget(m)"
              >
                {{
                  materialPickTarget === 'playlist'
                    ? t('mat.btnAdd')
                    : materialPickTarget === 'replaceItem'
                      ? t('mat.btnUse')
                      : t('mat.btnSetDefault')
                }}
              </button>
              <button type="button" class="icon-btn danger" @click="handleDeleteMaterial(m.id)">
                {{ t('common.delete') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 版本与检查更新弹窗 -->
    <div v-if="showUpdateModal" class="modal-mask modal-mask-top" @click.self="showUpdateModal = false">
      <div class="modal-card modal-update">
        <h3>{{ t('update.title') }}</h3>
        <div class="update-version-row">
          <span>{{ t('update.current') }} <strong>v{{ updateInfo?.currentVersion || '1.0.0' }}</strong></span>
          <span v-if="checkingUpdate" class="update-status">{{ t('update.checking') }}</span>
          <span v-else-if="updateInfo?.hasUpdate" class="update-status is-new">
            {{ t('update.newFound', { version: updateInfo.latestVersion }) }}
          </span>
          <span v-else-if="updateInfo?.configured && !updateInfo?.error" class="update-status is-latest">
            {{ t('update.upToDate') }}
          </span>
        </div>

        <p v-if="updateInfo?.error" class="update-tip is-warn">
          {{ updateInfo.error }}
        </p>
        <p v-else-if="updateInfo && !updateInfo.configured" class="update-tip">
          {{ t('update.notConfigured', { repo: 'UPDATE_GITHUB_REPO=owner/ScreenCast', manifest: 'UPDATE_MANIFEST_URL' }) }}
        </p>

        <div v-if="updateInfo?.changelog" class="update-changelog">
          <div class="update-changelog-title">{{ t('update.changelog') }}</div>
          <pre class="update-changelog-body">{{ updateInfo.changelog }}</pre>
        </div>

        <div class="update-cmd-box">
          <div class="update-cmd-label">{{ t('update.dockerLabel') }}</div>
          <code>docker compose pull &amp;&amp; docker compose up -d</code>
        </div>

        <div class="modal-footer">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="checkingUpdate"
            @click="runCheckUpdate(true)"
          >
            {{ checkingUpdate ? t('update.checking') : t('update.recheck') }}
          </button>
          <a
            v-if="updateInfo?.releaseUrl"
            :href="updateInfo.releaseUrl"
            target="_blank"
            class="btn btn-primary qr-download-btn"
          >
            {{ t('update.viewRelease') }}
          </a>
          <button type="button" class="btn btn-secondary" @click="showUpdateModal = false">{{ t('common.close') }}</button>
        </div>
      </div>
    </div>

    <!-- 自定义待机页 Logo 弹窗 -->
    <div v-if="showLogoModal" class="modal-mask modal-mask-top" @click.self="showLogoModal = false">
      <div class="modal-card modal-logo">
        <h3>{{ t('logo.title') }}</h3>
        <p class="card-sub">{{ t('logo.sub') }}</p>

        <div class="logo-preview-stage">
          <div
            v-if="logoDraft.trim()"
            class="logo-preview-badge"
            :class="{ 'no-bg': !logoBgDraft }"
          >
            <img :src="logoDraft.trim()" alt="Brand Logo Preview" class="logo-preview-img" />
          </div>
          <div v-else class="logo-preview-default">ScreenCast</div>
        </div>

        <label class="field" style="margin-top: 12px">
          <span>{{ t('logo.urlLabel') }}</span>
          <div class="upload-row">
            <input
              v-model="logoDraft"
              type="text"
              class="input"
              placeholder="/uploads/logo.svg or https://..."
            />
            <label class="btn btn-secondary upload-btn">
              {{ t('logo.upload') }}
              <input type="file" accept="image/*" hidden @change="onUploadBrandLogo" />
            </label>
          </div>
        </label>

        <label class="logo-bg-toggle">
          <input v-model="logoBgDraft" type="checkbox" class="device-check" />
          <span>{{ t('logo.bgToggle') }}</span>
          <span class="logo-bg-hint">{{ t('logo.bgHint') }}</span>
        </label>

        <div class="modal-footer">
          <button
            v-if="logoDraft.trim()"
            type="button"
            class="btn btn-danger-ghost"
            @click="logoDraft = ''"
          >
            {{ t('logo.clear') }}
          </button>
          <button type="button" class="btn btn-secondary" @click="showLogoModal = false">{{ t('common.cancel') }}</button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="savingLogo"
            @click="handleSaveLogo"
          >
            {{ savingLogo ? t('logo.saving') : t('logo.savePush') }}
          </button>
        </div>
      </div>
    </div>

    <!-- 播放地址二维码弹窗 -->
    <div v-if="qrModal.open" class="modal-mask modal-mask-top" @click.self="qrModal.open = false">
      <div class="modal-card modal-qr">
        <h3>{{ qrModal.title }}</h3>
        <p class="card-sub">{{ t('qr.sub') }}</p>
        <div class="qr-img-wrap">
          <img v-if="qrModal.dataUrl" :src="qrModal.dataUrl" alt="Player QR Code" class="qr-img" />
        </div>
        <div class="qr-url-box">{{ qrModal.url }}</div>
        <p v-if="isLocalhostOrigin" class="qr-warn">{{ t('qr.localhostWarn') }}</p>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="copyQrUrl">{{ t('qr.copyUrl') }}</button>
          <a
            v-if="qrModal.dataUrl"
            :href="qrModal.dataUrl"
            :download="`screencast-${qrModal.code}.png`"
            class="btn btn-secondary qr-download-btn"
          >
            {{ t('qr.download') }}
          </a>
          <button type="button" class="btn btn-primary" @click="qrModal.open = false">{{ t('common.close') }}</button>
        </div>
      </div>
    </div>

    <!-- 新增屏幕弹窗 -->
    <div v-if="showCreateModal" class="modal-mask" @click.self="showCreateModal = false">
      <div class="modal-card">
        <h3>{{ t('create.title') }}</h3>
        <div class="form-grid">
          <label class="field field-full">
            <span>{{ t('create.code') }}</span>
            <input v-model="newDevice.code" type="text" class="input" :placeholder="t('create.codePlaceholder')" />
          </label>
          <label class="field field-full">
            <span>{{ t('create.name') }}</span>
            <input v-model="newDevice.name" type="text" class="input" :placeholder="t('create.namePlaceholder')" />
          </label>
          <label class="field field-full">
            <span>{{ t('create.group') }}</span>
            <input v-model="newDevice.group" type="text" class="input" :placeholder="t('create.groupPlaceholder')" />
          </label>
          <div class="field field-full default-item-section">
            <div class="default-item-head">
              <span class="default-item-label">{{ t('create.defaultContent') }}</span>
              <div class="default-item-actions">
                <button
                  type="button"
                  class="chip-btn"
                  @click="openMaterialModal('all', 'createDefault')"
                >
                  {{ newDevice.defaultItem ? t('single.replaceFromLib') : t('single.pickFromLib') }}
                </button>
                <template v-if="!newDevice.defaultItem">
                  <button type="button" class="chip-btn" @click="newDevice.defaultItem = createEmptyItem('url')">+ {{ t('type.short.url') }}</button>
                  <button type="button" class="chip-btn" @click="newDevice.defaultItem = createEmptyItem('image')">+ {{ t('type.short.image') }}</button>
                  <button type="button" class="chip-btn" @click="newDevice.defaultItem = createEmptyItem('text')">+ {{ t('type.short.text') }}</button>
                  <button type="button" class="chip-btn" @click="newDevice.defaultItem = createEmptyItem('video')">+ {{ t('type.short.video') }}</button>
                </template>
                <button
                  v-else
                  type="button"
                  class="chip-btn chip-danger"
                  @click="newDevice.defaultItem = null"
                >
                  {{ t('common.clear') }}
                </button>
              </div>
            </div>

            <div v-if="newDevice.defaultItem" class="item-card" style="margin-top: 6px">
              <div class="item-card-head">
                <select
                  :value="newDevice.defaultItem.type"
                  class="input select-type"
                  @change="newDevice.defaultItem = createEmptyItem(($event.target as HTMLSelectElement).value as PlayItemType)"
                >
                  <option value="url">{{ t('type.url') }}</option>
                  <option value="image">{{ t('type.image') }}</option>
                  <option value="text">{{ t('type.text') }}</option>
                  <option value="video">{{ t('type.video') }}</option>
                </select>
              </div>

              <div v-if="newDevice.defaultItem.type === 'url'" class="item-fields">
                <label class="field field-full">
                  <span>{{ t('field.url') }}</span>
                  <input
                    v-model="newDevice.defaultItem.url"
                    type="text"
                    class="input"
                    placeholder="https://example.com/dashboard"
                  />
                </label>
              </div>

              <div v-else-if="newDevice.defaultItem.type === 'image'" class="item-fields">
                <label class="field field-full">
                  <span>{{ t('field.imageUrl') }}</span>
                  <div class="upload-row">
                    <input v-model="newDevice.defaultItem.url" type="text" class="input" placeholder="/uploads/xxx.jpg or https://..." />
                    <label class="btn btn-secondary upload-btn">
                      {{ t('common.uploadImage') }}
                      <input type="file" accept="image/*" hidden @change="onUpload($event, newDevice.defaultItem)" />
                    </label>
                  </div>
                  <span class="field-hint">{{ t('field.imageUrlHint') }}</span>
                </label>
                <label class="field">
                  <span>{{ t('field.fit') }}</span>
                  <select v-model="newDevice.defaultItem.fit" class="input">
                    <option value="cover">{{ t('fit.cover') }}</option>
                    <option value="contain">{{ t('fit.contain') }}</option>
                  </select>
                </label>
              </div>

              <div v-else-if="newDevice.defaultItem.type === 'video'" class="item-fields">
                <label class="field field-full">
                  <span>{{ t('field.videoUrl') }}</span>
                  <div class="upload-row">
                    <input v-model="newDevice.defaultItem.url" type="text" class="input" placeholder="/uploads/xxx.mp4 or https://..." />
                    <label class="btn btn-secondary upload-btn">
                      {{ t('common.uploadVideo') }}
                      <input type="file" accept="video/*" hidden @change="onUpload($event, newDevice.defaultItem)" />
                    </label>
                  </div>
                </label>
              </div>

              <div v-else class="item-fields">
                <label class="field field-full">
                  <span>{{ t('field.title') }}</span>
                  <textarea v-model="newDevice.defaultItem.title" rows="2" class="input" :placeholder="t('field.titlePlaceholder')" />
                </label>
                <label class="field">
                  <span>{{ t('field.subtitle') }}</span>
                  <input v-model="newDevice.defaultItem.subtitle" type="text" class="input" :placeholder="t('field.subtitlePlaceholder')" />
                </label>
                <label class="field">
                  <span>{{ t('field.theme') }}</span>
                  <select v-model="newDevice.defaultItem.theme" class="input">
                    <option v-for="(_preset, key) in TEXT_THEME_PRESETS" :key="key" :value="key">
                      {{ getThemeLabel(key) }}
                    </option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="showCreateModal = false">{{ t('common.cancel') }}</button>
          <button type="button" class="btn btn-primary" @click="handleCreate">{{ t('common.create') }}</button>
        </div>
      </div>
    </div>

    <!-- 实时预览小窗（右下角悬浮，点击可全屏预览） -->
    <div v-if="selectedCodes.length > 0" class="preview-dock" :class="{ collapsed: previewCollapsed }">
      <button
        v-if="previewCollapsed"
        type="button"
        class="preview-collapsed-pill"
        @click="previewCollapsed = false"
      >
        <span>{{ t('preview.expand') }}</span>
      </button>

      <div v-else class="preview-mini-card">
        <div class="preview-mini-bar">
          <div class="preview-mini-title">
            <span class="preview-live-dot" />
            <span>{{ t('preview.title') }}</span>
            <span v-if="previewUsingOverride" class="preview-tag warn">{{ t('preview.overrideTag') }}</span>
            <span v-else-if="previewItems.length > 0" class="preview-tag">
              {{ previewIndex + 1 }} / {{ previewItems.length }}
            </span>
          </div>
          <div class="preview-mini-ops">
            <template v-if="hasPreviewOverride && previewItems.length > 0">
              <button
                type="button"
                class="preview-mini-btn"
                @click="previewSource = previewSource === 'override' ? 'playlist' : 'override'"
              >
                {{ previewUsingOverride ? t('preview.viewList') : t('preview.viewOverride') }}
              </button>
            </template>
            <template v-if="!previewUsingOverride && previewItems.length > 1">
              <button type="button" class="preview-mini-btn" @click="stepPreview(-1)">‹</button>
              <button type="button" class="preview-mini-btn" @click="stepPreview(1)">›</button>
            </template>
            <button type="button" class="preview-mini-btn primary" @click="openFullscreenPreview">
              {{ t('preview.fullscreen') }}
            </button>
            <button type="button" class="preview-mini-btn" :title="t('preview.collapse')" @click="previewCollapsed = true">
              —
            </button>
          </div>
        </div>

        <div class="preview-mini-stage" :title="t('preview.clickHint')" @click="openFullscreenPreview">
          <!-- 待机 -->
          <div v-if="!previewCurrentItem" class="pv-standby">
            <div
              v-if="brandLogo"
              class="pv-standby-logo-badge"
              :class="{ 'no-bg': !brandLogoBg }"
            >
              <img :src="brandLogo" alt="Brand Logo" class="pv-standby-logo" />
            </div>
            <div v-else class="pv-standby-badge">ScreenCast</div>
            <div class="pv-standby-time">{{ previewClockTime }}</div>
            <div class="pv-standby-date">{{ previewClockDate }}</div>
            <div class="pv-standby-title">{{ previewTitle }}</div>
          </div>

          <!-- 各屏默认内容占位 -->
          <div v-else-if="previewCurrentItem.type === 'deviceDefault'" class="pv-standby">
            <div class="pv-standby-badge">{{ t('type.deviceDefault') }}</div>
            <div class="pv-standby-title">{{ t('preview.defaultRefTitle') }}</div>
            <div class="pv-standby-date">
              {{ t('preview.defaultRefCount', { configured: selectedDevicesWithDefaultCount, total: selectedDevices.length }) }}
            </div>
          </div>

          <!-- URL -->
          <template v-else-if="previewCurrentItem.type === 'url'">
            <iframe
              v-if="previewCurrentItem.url?.trim()"
              :key="`mini-url-${previewCurrentItem.id}-${previewCurrentItem.url}`"
              :src="previewCurrentItem.url"
              class="pv-iframe"
              frameborder="0"
            />
            <div v-else class="pv-empty-tip">{{ t('preview.fillUrl') }}</div>
          </template>

          <!-- Image -->
          <template v-else-if="previewCurrentItem.type === 'image'">
            <img
              v-if="previewCurrentItem.url?.trim()"
              :src="previewCurrentItem.url"
              alt=""
              class="pv-media"
              :class="previewCurrentItem.fit === 'contain' ? 'fit-contain' : 'fit-cover'"
            />
            <div v-else class="pv-empty-tip">{{ t('preview.fillImage') }}</div>
          </template>

          <!-- Video -->
          <template v-else-if="previewCurrentItem.type === 'video'">
            <video
              v-if="previewCurrentItem.url?.trim()"
              :key="`mini-vid-${previewCurrentItem.id}-${previewCurrentItem.url}`"
              :src="previewCurrentItem.url"
              class="pv-media fit-contain"
              autoplay
              muted
              loop
              playsinline
            />
            <div v-else class="pv-empty-tip">{{ t('preview.fillVideo') }}</div>
          </template>

          <!-- Text -->
          <div v-else class="pv-text pv-text-mini" :style="resolveTextStageStyle(previewCurrentItem)">
            <div v-if="previewCurrentItem.bgImage" class="pv-text-mask" />
            <div class="pv-text-inner">
              <div class="pv-text-title" :style="{ color: resolveTextColor(previewCurrentItem) }">
                {{ previewCurrentItem.title || t('player.welcomeFallback') }}
              </div>
              <div
                v-if="previewCurrentItem.subtitle"
                class="pv-text-sub"
                :style="{ color: resolveSubTextColor(previewCurrentItem) }"
              >
                {{ previewCurrentItem.subtitle }}
              </div>
            </div>
          </div>

          <!-- 跑马灯 -->
          <div v-if="previewMarquee" class="pv-marquee pv-marquee-mini">
            <span>{{ previewMarquee }}</span>
          </div>

          <!-- 悬浮提示 -->
          <div class="preview-hover-mask">
            <span>{{ t('preview.clickHint') }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 全屏预览弹层 -->
    <div v-if="fullscreenPreviewOpen" ref="fullscreenPreviewRef" class="preview-fs-overlay">
      <div class="preview-fs-toolbar">
        <span class="preview-fs-info">
          {{ previewTitle }}
          <template v-if="previewUsingOverride"> · {{ t('preview.fsOverride') }}</template>
          <template v-else-if="previewItems.length > 0">
            · {{ t('preview.fsItemIndex', { current: previewIndex + 1, total: previewItems.length }) }}
          </template>
        </span>
        <div class="preview-fs-ops">
          <button
            v-if="hasPreviewOverride && previewItems.length > 0"
            type="button"
            class="preview-fs-btn"
            @click="previewSource = previewSource === 'override' ? 'playlist' : 'override'"
          >
            {{ previewUsingOverride ? t('preview.switchToList') : t('preview.switchToOverride') }}
          </button>
          <template v-if="!previewUsingOverride && previewItems.length > 1">
            <button type="button" class="preview-fs-btn" @click="stepPreview(-1)">{{ t('preview.prev') }}</button>
            <button type="button" class="preview-fs-btn" @click="stepPreview(1)">{{ t('preview.next') }}</button>
          </template>
          <button type="button" class="preview-fs-btn" @click="toggleBrowserFullscreenPreview">
            {{ t('preview.browserFs') }}
          </button>
          <button type="button" class="preview-fs-btn close" @click="closeFullscreenPreview">
            {{ t('preview.exit') }}
          </button>
        </div>
      </div>

      <div class="preview-fs-stage">
        <div v-if="!previewCurrentItem" class="pv-standby pv-standby-fs">
          <div
            v-if="brandLogo"
            class="pv-standby-logo-badge"
            :class="{ 'no-bg': !brandLogoBg }"
          >
            <img :src="brandLogo" alt="Brand Logo" class="pv-standby-logo" />
          </div>
          <div v-else class="pv-standby-badge">ScreenCast</div>
          <div class="pv-standby-time">{{ previewClockTime }}</div>
          <div class="pv-standby-date">{{ previewClockDate }}</div>
          <div class="pv-standby-title">{{ previewTitle }}</div>
        </div>

        <div v-else-if="previewCurrentItem.type === 'deviceDefault'" class="pv-standby pv-standby-fs">
          <div class="pv-standby-badge">{{ t('type.deviceDefault') }}</div>
          <div class="pv-standby-title">{{ t('preview.defaultRefFsTitle') }}</div>
          <div class="pv-standby-date">
            {{ t('preview.defaultRefFsCount', { total: selectedDevices.length, configured: selectedDevicesWithDefaultCount }) }}
          </div>
        </div>

        <template v-else-if="previewCurrentItem.type === 'url'">
          <iframe
            v-if="previewCurrentItem.url?.trim()"
            :key="`fs-url-${previewCurrentItem.id}-${previewCurrentItem.url}`"
            :src="previewCurrentItem.url"
            class="pv-iframe pv-iframe-interactive"
            frameborder="0"
            allow="autoplay; fullscreen"
            allowfullscreen
          />
          <div v-else class="pv-empty-tip pv-empty-fs">{{ t('preview.fillUrl') }}</div>
        </template>

        <template v-else-if="previewCurrentItem.type === 'image'">
          <img
            v-if="previewCurrentItem.url?.trim()"
            :src="previewCurrentItem.url"
            alt=""
            class="pv-media"
            :class="previewCurrentItem.fit === 'contain' ? 'fit-contain' : 'fit-cover'"
          />
          <div v-else class="pv-empty-tip pv-empty-fs">{{ t('preview.fillImage') }}</div>
        </template>

        <template v-else-if="previewCurrentItem.type === 'video'">
          <video
            v-if="previewCurrentItem.url?.trim()"
            :key="`fs-vid-${previewCurrentItem.id}-${previewCurrentItem.url}`"
            :src="previewCurrentItem.url"
            class="pv-media fit-contain"
            autoplay
            muted
            loop
            playsinline
          />
          <div v-else class="pv-empty-tip pv-empty-fs">{{ t('preview.fillVideo') }}</div>
        </template>

        <div v-else class="pv-text pv-text-fs" :style="resolveTextStageStyle(previewCurrentItem)">
          <div v-if="previewCurrentItem.bgImage" class="pv-text-mask" />
          <div class="pv-text-inner">
            <h1 class="pv-text-title" :style="{ color: resolveTextColor(previewCurrentItem) }">
              {{ previewCurrentItem.title || t('player.welcomeFallback') }}
            </h1>
            <p
              v-if="previewCurrentItem.subtitle"
              class="pv-text-sub"
              :style="{ color: resolveSubTextColor(previewCurrentItem) }"
            >
              {{ previewCurrentItem.subtitle }}
            </p>
          </div>
        </div>

        <div v-if="previewMarquee" class="pv-marquee pv-marquee-fs">
          <div class="pv-marquee-track">
            <span>{{ previewMarquee }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 轻量 Toast -->
    <div v-if="toastMsg" class="toast">{{ toastMsg }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import QRCode from 'qrcode'
import {
  batchOperateDevices,
  checkAdminAuth,
  checkSystemUpdate,
  createDevice,
  fetchDevices,
  fetchSettings,
  loginAdmin,
  logoutAdmin,
  reloadDevice,
  removeDevice,
  resetDevice,
  saveDevice,
  saveSettings,
  setupAdminPassword,
  uploadMediaFile,
} from '../api'
import {
  createEmptyItem,
  TEXT_THEME_PRESETS,
  type BatchPlayItem,
  type DeviceConfig,
  type MaterialItem,
  type PerDeviceItemOverride,
  type PlayItem,
  type PlayItemType,
  type UpdateCheckResult,
} from '../types'
import { useI18n } from '../i18n'

const { t, locale, toggleLocale, formatStandbyDate, getThemeLabel, getTypeShortLabel } = useI18n()

const authChecked = ref(false)
const passwordInitialized = ref(true)
const authenticated = ref(false)
const setupPassword = ref('')
const setupPasswordConfirm = ref('')
const loginPassword = ref('')
const loginError = ref('')
const loggingIn = ref(false)

const devices = ref<DeviceConfig[]>([])
const updateInfo = ref<UpdateCheckResult | null>(null)
const showUpdateModal = ref(false)
const checkingUpdate = ref(false)
const brandLogo = ref('')
const brandLogoBg = ref(true)
const showLogoModal = ref(false)
const logoDraft = ref('')
const logoBgDraft = ref(true)
const savingLogo = ref(false)
const selectedGroups = ref<string[]>([])
const groupDropdownOpen = ref(false)
const groupDropdownRef = ref<HTMLElement | null>(null)
const editMode = ref<'batch' | 'single'>('batch')
const selectedCodes = ref<string[]>([])
const activeSingleCode = ref('')
const draft = ref<DeviceConfig | null>(null)
const overrideExpireLocal = ref('')
const saving = ref(false)
const toastMsg = ref('')

/* 批量编辑状态（默认打开即处于批量设置播放列表模式） */
const batchItems = ref<BatchPlayItem[]>([])
const expandedOverrideIds = ref<Record<string, boolean>>({})
const showBatchOverride = ref(false)
const batchOverride = ref<PlayItem>(createEmptyItem('text'))
const batchExpireLocal = ref('')
const batchMarquee = ref('')

/* 本地常用播放素材管理（纯前端 localStorage 存储） */
const MATERIALS_STORAGE_KEY = 'screencast:local_materials'
const MAX_RECENT_MATERIALS = 30
const DEFAULT_WELCOME_TITLE = 'ScreenCast 播控终端已就绪'

const materialTypeTabs = computed<Array<{ value: 'all' | PlayItemType; label: string }>>(() => [
  { value: 'all', label: t('type.all') },
  { value: 'url', label: t('type.url') },
  { value: 'image', label: t('type.image') },
  { value: 'text', label: t('type.text') },
  { value: 'video', label: t('type.video') },
])
const materials = ref<MaterialItem[]>([])
const showMaterialModal = ref(false)
const showAddMaterialForm = ref(false)
const materialPickTarget = ref<'playlist' | 'singleDefault' | 'createDefault' | 'replaceItem'>('playlist')
const materialReplaceItemRef = ref<PlayItem | BatchPlayItem | null>(null)
const materialTypeFilter = ref<'all' | PlayItemType>('all')
const materialSourceFilter = ref<'all' | 'manual' | 'recent'>('all')
const newMaterial = ref<PlayItem>(createEmptyItem('image'))
const newMaterialName = ref('')

const filteredMaterials = computed(() =>
  materials.value.filter((m) => {
    if (materialTypeFilter.value !== 'all' && m.type !== materialTypeFilter.value) return false
    if (materialSourceFilter.value !== 'all' && m.source !== materialSourceFilter.value) return false
    return true
  })
)

function materialTypeLabel(type: PlayItemType) {
  return getTypeShortLabel(type)
}

function genLocalId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function getMaterialFingerprint(item: Partial<PlayItem>): string {
  if (!item || !item.type) return ''
  if (item.type === 'url' || item.type === 'image' || item.type === 'video') {
    const url = String(item.url || '').trim()
    return url ? `${item.type}:${url}` : ''
  }
  const title = String(item.title || '').trim()
  const subtitle = String(item.subtitle || '').trim()
  const bgImage = String(item.bgImage || '').trim()
  if (!title && !subtitle && !bgImage) return ''
  if (title === DEFAULT_WELCOME_TITLE && !bgImage) return ''
  return `text:${title}|${subtitle}|${item.theme || 'navy'}|${bgImage}`
}

function deriveMaterialName(item: Partial<MaterialItem>): string {
  if (item.name && item.name.trim()) return item.name.trim().slice(0, 60)
  if (item.type === 'text') {
    const firstLine = String(item.title || '')
      .split('\n')[0]
      .trim()
    return (firstLine || '欢迎文案').slice(0, 40)
  }
  const url = String(item.url || '').trim()
  if (item.type === 'url') {
    try {
      const parsed = new URL(url)
      return `${parsed.host}${parsed.pathname}`.slice(0, 50)
    } catch {
      return url.slice(0, 50) || '网页链接'
    }
  }
  const basename = (url.split('?')[0] || '').split('/').pop() || ''
  return basename.slice(0, 50) || (item.type === 'image' ? '图片素材' : '视频素材')
}

function loadLocalMaterials() {
  try {
    const raw = localStorage.getItem(MATERIALS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    materials.value = Array.isArray(parsed) ? parsed : []
  } catch {
    materials.value = []
  }
}

function persistLocalMaterials() {
  try {
    localStorage.setItem(MATERIALS_STORAGE_KEY, JSON.stringify(materials.value))
  } catch {
    // ignore
  }
}

function recordLocalMaterials(
  items: Array<Partial<MaterialItem>>,
  source: 'manual' | 'recent'
): boolean {
  const now = new Date().toISOString()
  const nextList = [...materials.value]
  let addedOrUpdated = false

  for (const raw of items) {
    if (!raw || !raw.type) continue
    const fp = getMaterialFingerprint(raw)
    if (!fp) continue

    const cleanItem: PlayItem = {
      id: genLocalId(),
      type: raw.type,
      durationSec: Math.max(3, Number(raw.durationSec) || 15),
      ...(raw.type === 'url' ? { url: String(raw.url || '').trim() } : {}),
      ...(raw.type === 'image'
        ? { url: String(raw.url || '').trim(), fit: raw.fit === 'contain' ? 'contain' : 'cover' }
        : {}),
      ...(raw.type === 'video' ? { url: String(raw.url || '').trim() } : {}),
      ...(raw.type === 'text'
        ? {
            title: String(raw.title || ''),
            subtitle: String(raw.subtitle || ''),
            theme: raw.theme || 'navy',
            bgColor: String(raw.bgColor || ''),
            bgImage: String(raw.bgImage || '').trim(),
            textColor: String(raw.textColor || ''),
          }
        : {}),
    }

    const existingIdx = nextList.findIndex((m) => getMaterialFingerprint(m) === fp)
    if (existingIdx !== -1) {
      const existing = nextList[existingIdx]
      const updated: MaterialItem = {
        ...cleanItem,
        id: existing.id,
        name:
          source === 'manual' && raw.name?.trim()
            ? deriveMaterialName(raw)
            : existing.name || deriveMaterialName(raw),
        source: existing.source === 'manual' || source === 'manual' ? 'manual' : 'recent',
        updatedAt: now,
      }
      nextList.splice(existingIdx, 1)
      nextList.unshift(updated)
      addedOrUpdated = true
    } else {
      nextList.unshift({
        ...cleanItem,
        name: deriveMaterialName(raw),
        source,
        updatedAt: now,
      })
      addedOrUpdated = true
    }
  }

  if (addedOrUpdated) {
    let recentCount = 0
    materials.value = nextList.filter((m) => {
      if (m.source === 'manual') return true
      recentCount += 1
      return recentCount <= MAX_RECENT_MATERIALS
    })
    persistLocalMaterials()
  }
  return addedOrUpdated
}

function openMaterialModal(
  type: 'all' | PlayItemType = 'all',
  target: 'playlist' | 'singleDefault' | 'createDefault' | 'replaceItem' = 'playlist'
) {
  materialTypeFilter.value = type
  materialPickTarget.value = target
  if (target !== 'replaceItem') {
    materialReplaceItemRef.value = null
  }
  loadLocalMaterials()
  showMaterialModal.value = true
}

function openMaterialForItem(item: PlayItem | BatchPlayItem) {
  if (item.type === 'deviceDefault') return
  materialReplaceItemRef.value = item
  openMaterialModal(item.type, 'replaceItem')
}

function changeNewMaterialType(type: PlayItemType) {
  newMaterial.value = createEmptyItem(type)
}

function handleCreateMaterial() {
  const ok = recordLocalMaterials(
    [{ ...newMaterial.value, name: newMaterialName.value.trim() }],
    'manual'
  )
  if (!ok) {
    showToast(t('toast.matInvalid'))
    return
  }
  newMaterialName.value = ''
  newMaterial.value = createEmptyItem(newMaterial.value.type)
  showAddMaterialForm.value = false
  showToast(t('toast.matAdded'))
}

function saveItemToMaterials(item: PlayItem) {
  const ok = recordLocalMaterials([item], 'manual')
  if (!ok) {
    showToast(t('toast.matInvalid'))
    return
  }
  showToast(t('toast.matSaved'))
}

function handleDeleteMaterial(id: string) {
  materials.value = materials.value.filter((m) => m.id !== id)
  persistLocalMaterials()
  showToast(t('toast.matDeleted'))
}

function applyMaterialToTarget(m: MaterialItem) {
  const cloned: PlayItem = {
    ...JSON.parse(JSON.stringify(m)),
    id: genLocalId(),
  }
  delete (cloned as any).name
  delete (cloned as any).source
  delete (cloned as any).updatedAt

  if (materialPickTarget.value === 'replaceItem' && materialReplaceItemRef.value) {
    const targetItem = materialReplaceItemRef.value
    const keepId = targetItem.id
    const keepDuration = targetItem.durationSec || cloned.durationSec || 15
    const keepOverrides = 'perDeviceOverrides' in targetItem ? targetItem.perDeviceOverrides : undefined
    Object.keys(targetItem).forEach((k) => {
      delete (targetItem as any)[k]
    })
    Object.assign(targetItem, cloned, {
      id: keepId,
      durationSec: keepDuration,
      ...(keepOverrides ? { perDeviceOverrides: keepOverrides } : {}),
    })
    materialReplaceItemRef.value = null
    showMaterialModal.value = false
    showToast(t('toast.matFilled', { name: m.name }))
    return
  }

  if (materialPickTarget.value === 'singleDefault' && draft.value) {
    draft.value.defaultItem = cloned
    showMaterialModal.value = false
    showToast(t('toast.matSetSingleDefault', { name: m.name }))
    return
  }
  if (materialPickTarget.value === 'createDefault') {
    newDevice.value.defaultItem = cloned
    showMaterialModal.value = false
    showToast(t('toast.matSetCreateDefault', { name: m.name }))
    return
  }

  if (editMode.value === 'single' && draft.value) {
    draft.value.items.push(cloned)
    showToast(t('toast.matAddedSingle', { name: draft.value.name || draft.value.code }))
  } else {
    batchItems.value.push(cloned)
    showToast(t('toast.matAddedBatch', { name: m.name }))
  }
}

function setSingleDefaultType(type: PlayItemType) {
  if (!draft.value) return
  draft.value.defaultItem = createEmptyItem(type)
}

/* 实时预览小窗 & 全屏预览 */
const previewCollapsed = ref(false)
const fullscreenPreviewOpen = ref(false)
const fullscreenPreviewRef = ref<HTMLElement | null>(null)
const previewIndex = ref(0)
const previewSource = ref<'playlist' | 'override'>('playlist')
const previewNowMs = ref(Date.now())
let previewClockTimer: ReturnType<typeof setInterval> | null = null

const pad2 = (n: number) => String(n).padStart(2, '0')

const previewClockTime = computed(() => {
  const d = new Date(previewNowMs.value)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
})

const previewClockDate = computed(() => formatStandbyDate(previewNowMs.value, locale.value))

const previewTitle = computed(() => {
  if (editMode.value === 'single' && draft.value) {
    return draft.value.name || draft.value.code
  }
  return t('preview.batchTitle', { count: selectedCodes.value.length })
})

const previewItems = computed<BatchPlayItem[]>(() => {
  if (editMode.value === 'single') {
    return draft.value?.items || []
  }
  return batchItems.value
})

const previewOverrideItem = computed<PlayItem | null>(() => {
  if (editMode.value === 'single') {
    return draft.value?.overrideItem || null
  }
  return showBatchOverride.value ? batchOverride.value : null
})

const hasPreviewOverride = computed(() => Boolean(previewOverrideItem.value))

const previewUsingOverride = computed(() => {
  if (!previewOverrideItem.value) return false
  if (previewItems.value.length === 0) return true
  return previewSource.value === 'override'
})

const previewCurrentItem = computed<BatchPlayItem | null>(() => {
  if (previewUsingOverride.value) return previewOverrideItem.value
  if (previewItems.value.length === 0) return null
  const idx = previewIndex.value % previewItems.value.length
  return previewItems.value[idx] || null
})

const previewMarquee = computed(() => {
  if (editMode.value === 'single') {
    return (draft.value?.marqueeText || '').trim()
  }
  return batchMarquee.value.trim()
})

watch(
  () => previewItems.value.length,
  (len) => {
    if (len === 0) {
      previewIndex.value = 0
    } else if (previewIndex.value >= len) {
      previewIndex.value = len - 1
    }
  }
)

watch(
  () => [editMode.value, activeSingleCode.value],
  () => {
    previewIndex.value = 0
    previewSource.value = previewOverrideItem.value ? 'override' : 'playlist'
  }
)

function stepPreview(delta: number) {
  const len = previewItems.value.length
  if (len <= 1) return
  previewIndex.value = (previewIndex.value + delta + len) % len
}

function openFullscreenPreview() {
  fullscreenPreviewOpen.value = true
}

function closeFullscreenPreview() {
  fullscreenPreviewOpen.value = false
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {})
  }
}

function toggleBrowserFullscreenPreview() {
  const el = fullscreenPreviewRef.value
  if (!el) return
  if (!document.fullscreenElement) {
    el.requestFullscreen?.().catch(() => {})
  } else {
    document.exitFullscreen?.().catch(() => {})
  }
}

function handlePreviewKeydown(ev: KeyboardEvent) {
  if (!fullscreenPreviewOpen.value) return
  if (ev.key === 'Escape') {
    closeFullscreenPreview()
  } else if (ev.key === 'ArrowLeft') {
    stepPreview(-1)
  } else if (ev.key === 'ArrowRight') {
    stepPreview(1)
  }
}

function resolveTextStageStyle(item: Pick<PlayItem, 'bgImage' | 'theme' | 'bgColor'>) {
  const style: Record<string, string> = {}
  if (item.bgImage) {
    style.backgroundImage = `url(${item.bgImage})`
    style.backgroundSize = 'cover'
    style.backgroundPosition = 'center'
  } else if (item.theme && item.theme !== 'custom' && TEXT_THEME_PRESETS[item.theme]) {
    style.background = TEXT_THEME_PRESETS[item.theme].bg
  } else {
    style.background = item.bgColor || TEXT_THEME_PRESETS.navy.bg
  }
  return style
}

function resolveTextColor(item: Pick<PlayItem, 'textColor' | 'theme'>) {
  if (item.textColor) return item.textColor
  if (item.theme && item.theme !== 'custom' && TEXT_THEME_PRESETS[item.theme]) {
    return TEXT_THEME_PRESETS[item.theme].color
  }
  return '#ffffff'
}

function resolveSubTextColor(item: Pick<PlayItem, 'textColor' | 'theme'>) {
  if (item.textColor) return item.textColor
  if (item.theme && item.theme !== 'custom' && TEXT_THEME_PRESETS[item.theme]) {
    return TEXT_THEME_PRESETS[item.theme].subColor
  }
  return 'rgba(255,255,255,0.82)'
}

let initializedSelection = false
let toastTimer: ReturnType<typeof setTimeout> | null = null
function showToast(msg: string) {
  toastMsg.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMsg.value = ''
  }, 2600)
}

const groups = computed(() => {
  const set = new Set<string>()
  for (const d of devices.value) {
    if (d.group) set.add(d.group)
  }
  return Array.from(set)
})

const groupCountMap = computed(() => {
  const map: Record<string, number> = {}
  for (const d of devices.value) {
    if (d.group) map[d.group] = (map[d.group] || 0) + 1
  }
  return map
})

const groupFilterLabel = computed(() => {
  if (selectedGroups.value.length === 0) return t('admin.allGroups')
  if (selectedGroups.value.length === 1) return selectedGroups.value[0]
  return t('admin.selectedGroups', { count: selectedGroups.value.length })
})

const filteredDevices = computed(() => {
  if (selectedGroups.value.length === 0) return devices.value
  return devices.value.filter((d) => selectedGroups.value.includes(d.group))
})

function toggleGroupFilter(group: string) {
  const idx = selectedGroups.value.indexOf(group)
  if (idx === -1) {
    selectedGroups.value = [...selectedGroups.value, group]
  } else {
    selectedGroups.value = selectedGroups.value.filter((g) => g !== group)
  }
}

function handleDocClick(ev: MouseEvent) {
  if (!groupDropdownOpen.value) return
  const el = groupDropdownRef.value
  if (el && !el.contains(ev.target as Node)) {
    groupDropdownOpen.value = false
  }
}

const onlineCount = computed(() => devices.value.filter((d) => d.online).length)

const selectedDevices = computed(() =>
  devices.value.filter((d) => selectedCodes.value.includes(d.code))
)

const selectedDevicesWithDefaultCount = computed(
  () => selectedDevices.value.filter((d) => Boolean(d.defaultItem)).length
)

const selectedDevice = computed(
  () => devices.value.find((d) => d.code === activeSingleCode.value) || null
)

function toLocalDatetimeInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalDatetimeInput(localStr: string): string | null {
  if (!localStr) return null
  const d = new Date(localStr)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function selectSingle(code: string) {
  const target = devices.value.find((d) => d.code === code)
  if (!target) return
  editMode.value = 'single'
  activeSingleCode.value = code
  selectedCodes.value = [code]
  const clonedTarget = JSON.parse(JSON.stringify(target)) as DeviceConfig
  if (!clonedTarget.defaultItem && clonedTarget.defaultUrl?.trim()) {
    clonedTarget.defaultItem = {
      ...createEmptyItem('url'),
      url: clonedTarget.defaultUrl.trim(),
    }
  }
  draft.value = {
    defaultUrl: '',
    defaultItem: null,
    ...clonedTarget,
  }
  overrideExpireLocal.value = toLocalDatetimeInput(target.overrideExpireAt)
}

function toggleCheck(code: string) {
  const idx = selectedCodes.value.indexOf(code)
  if (idx === -1) {
    selectedCodes.value = [...selectedCodes.value, code]
  } else {
    selectedCodes.value = selectedCodes.value.filter((c) => c !== code)
  }
  editMode.value = 'batch'
}

function selectAllFiltered() {
  selectedCodes.value = filteredDevices.value.map((d) => d.code)
  editMode.value = 'batch'
}

function clearSelection() {
  selectedCodes.value = []
  activeSingleCode.value = ''
  draft.value = null
  editMode.value = 'batch'
}

function enterBatchMode() {
  editMode.value = 'batch'
  if (selectedCodes.value.length <= 1 && devices.value.length > 0) {
    selectedCodes.value = filteredDevices.value.map((d) => d.code)
  }
}

async function runCheckUpdate(notify = false) {
  checkingUpdate.value = true
  try {
    const res = await checkSystemUpdate()
    updateInfo.value = res
    if (notify) {
      if (res.error) showToast(res.error)
      else if (!res.configured) showToast(t('toast.updateNotConfigured'))
      else if (res.hasUpdate) showToast(t('toast.updateFound', { version: res.latestVersion }))
      else showToast(t('toast.updateLatest', { version: res.currentVersion }))
    }
  } catch (err: any) {
    if (notify) showToast(err?.message || t('toast.updateFailed'))
  } finally {
    checkingUpdate.value = false
  }
}

function openUpdateModal() {
  showUpdateModal.value = true
  runCheckUpdate(false)
}

async function refreshSettings() {
  try {
    const s = await fetchSettings()
    brandLogo.value = s.brandLogo || ''
    brandLogoBg.value = s.brandLogoBg !== false
  } catch {
    // ignore
  }
}

function openLogoModal() {
  logoDraft.value = brandLogo.value
  logoBgDraft.value = brandLogoBg.value
  showLogoModal.value = true
}

async function onUploadBrandLogo(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const res = await uploadMediaFile(file)
    logoDraft.value = res.url
    showToast(t('toast.logoUploadOk'))
  } catch (err: any) {
    showToast(err?.message || t('toast.uploadFailed'))
  } finally {
    input.value = ''
  }
}

async function handleSaveLogo() {
  savingLogo.value = true
  try {
    const res = await saveSettings({
      brandLogo: logoDraft.value.trim(),
      brandLogoBg: logoBgDraft.value,
    })
    brandLogo.value = res.brandLogo || ''
    brandLogoBg.value = res.brandLogoBg !== false
    showLogoModal.value = false
    showToast(brandLogo.value ? t('toast.logoSaved') : t('toast.logoCleared'))
  } catch (err: any) {
    showToast(err?.message || t('toast.saveFailed'))
  } finally {
    savingLogo.value = false
  }
}

async function refreshList() {
  try {
    devices.value = await fetchDevices()
    const validSet = new Set(devices.value.map((d) => d.code))
    const validGroups = new Set(devices.value.map((d) => d.group).filter(Boolean))
    selectedCodes.value = selectedCodes.value.filter((c) => validSet.has(c))
    selectedGroups.value = selectedGroups.value.filter((g) => validGroups.has(g))

    if (!initializedSelection && devices.value.length > 0) {
      initializedSelection = true
      selectedCodes.value = devices.value.map((d) => d.code)
      editMode.value = 'batch'
      return
    }

    if (editMode.value === 'single') {
      if (activeSingleCode.value && validSet.has(activeSingleCode.value)) {
        if (!draft.value) selectSingle(activeSingleCode.value)
      } else {
        activeSingleCode.value = ''
        draft.value = null
        editMode.value = 'batch'
        selectedCodes.value = devices.value.map((d) => d.code)
      }
    }
  } catch (err: any) {
    showToast(err?.message || t('toast.loadFailed'))
  }
}

function getPlayerUrl(code: string) {
  return `${window.location.origin}/player?code=${encodeURIComponent(code)}`
}

async function copyPlayerUrl(code: string) {
  const url = getPlayerUrl(code)
  try {
    await navigator.clipboard.writeText(url)
    showToast(t('toast.urlCopied'))
  } catch {
    showToast(url)
  }
}

/* 播放地址二维码弹窗 */
const qrModal = ref({
  open: false,
  code: '',
  title: '',
  url: '',
  dataUrl: '',
})

const isLocalhostOrigin = computed(() => {
  const host = window.location.hostname
  return host === 'localhost' || host === '127.0.0.1'
})

async function openQrModal(code: string, name: string) {
  const url = getPlayerUrl(code)
  try {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 260,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
    qrModal.value = {
      open: true,
      code,
      title: `${name} · ${t('qr.titleSuffix')}`,
      url,
      dataUrl,
    }
  } catch {
    showToast(t('toast.qrFailed'))
  }
}

async function copyQrUrl() {
  if (!qrModal.value.url) return
  try {
    await navigator.clipboard.writeText(qrModal.value.url)
    showToast(t('toast.urlCopied'))
  } catch {
    showToast(qrModal.value.url)
  }
}

/* 通用播放列表编辑操作（单屏 / 批量共用） */
function addItemTo(list: Array<PlayItem | BatchPlayItem>, type: PlayItemType) {
  list.push(createEmptyItem(type))
}

function addBatchDefaultItem() {
  batchItems.value.push({
    id: genLocalId(),
    type: 'deviceDefault',
    durationSec: 60,
  })
}

function changeBatchItemType(idx: number, type: BatchPlayItem['type']) {
  const prev = batchItems.value[idx]
  if (type === 'deviceDefault') {
    batchItems.value[idx] = {
      id: prev.id,
      type: 'deviceDefault',
      durationSec: prev.durationSec || 60,
    }
    return
  }
  const next: BatchPlayItem = createEmptyItem(type)
  next.id = prev.id
  next.durationSec = prev.durationSec || next.durationSec
  batchItems.value[idx] = next
}

function toggleBatchItemOverridePanel(itemId: string) {
  expandedOverrideIds.value = {
    ...expandedOverrideIds.value,
    [itemId]: !expandedOverrideIds.value[itemId],
  }
}

function hasDeviceOverride(item: BatchPlayItem, code: string): boolean {
  const ov = item.perDeviceOverrides?.[code]
  if (!ov) return false
  return Boolean(ov.url?.trim() || ov.title?.trim() || ov.subtitle?.trim())
}

function countItemOverrides(item: BatchPlayItem): number {
  return selectedCodes.value.filter((code) => hasDeviceOverride(item, code)).length
}

function getDeviceOverrideField(
  item: BatchPlayItem,
  code: string,
  field: keyof PerDeviceItemOverride
): string {
  return item.perDeviceOverrides?.[code]?.[field] || ''
}

function setDeviceOverrideField(
  item: BatchPlayItem,
  code: string,
  field: keyof PerDeviceItemOverride,
  value: string
) {
  if (!item.perDeviceOverrides) item.perDeviceOverrides = {}
  const prev = item.perDeviceOverrides[code] || {}
  const next: PerDeviceItemOverride = { ...prev, [field]: value }
  if (!next.url?.trim() && !next.title?.trim() && !next.subtitle?.trim()) {
    delete item.perDeviceOverrides[code]
  } else {
    item.perDeviceOverrides[code] = next
  }
}

function clearDeviceOverride(item: BatchPlayItem, code: string) {
  if (!item.perDeviceOverrides) return
  delete item.perDeviceOverrides[code]
}

async function onUploadPerDeviceOverride(ev: Event, item: BatchPlayItem, code: string) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const res = await uploadMediaFile(file)
    setDeviceOverrideField(item, code, 'url', res.url)
    showToast(t('toast.uploadOk'))
  } catch (err: any) {
    showToast(err?.message || t('toast.uploadFailed'))
  } finally {
    input.value = ''
  }
}

function removeItemIn(list: Array<PlayItem | BatchPlayItem>, idx: number) {
  list.splice(idx, 1)
}

function moveItemIn(list: Array<PlayItem | BatchPlayItem>, idx: number, delta: number) {
  const targetIdx = idx + delta
  if (targetIdx < 0 || targetIdx >= list.length) return
  const [item] = list.splice(idx, 1)
  list.splice(targetIdx, 0, item)
}

function changeItemTypeIn(list: PlayItem[], idx: number, type: PlayItemType) {
  const prev = list[idx]
  const next = createEmptyItem(type)
  next.id = prev.id
  next.durationSec = prev.durationSec || next.durationSec
  list[idx] = next
}

function loadItemsFromDevice(ev: Event) {
  const select = ev.target as HTMLSelectElement
  const code = select.value
  select.value = ''
  if (!code) return
  const dev = devices.value.find((d) => d.code === code)
  if (!dev) return
  batchItems.value = JSON.parse(JSON.stringify(dev.items || []))
  showToast(t('toast.loadedTemplate', { name: dev.name }))
}

/* 批量操作 */
async function handleBatchSaveItems() {
  if (selectedCodes.value.length === 0) {
    showToast(t('toast.selectOne'))
    return
  }
  saving.value = true
  try {
    const res = await batchOperateDevices({
      codes: selectedCodes.value,
      action: 'setItems',
      items: batchItems.value,
    })
    recordLocalMaterials(
      batchItems.value.filter((i): i is PlayItem => i.type !== 'deviceDefault'),
      'recent'
    )
    await refreshList()
    showToast(t('toast.batchPushed', { count: res.count }))
  } catch (err: any) {
    showToast(err?.message || t('toast.batchPushFailed'))
  } finally {
    saving.value = false
  }
}

async function handleBatchReset() {
  if (selectedCodes.value.length === 0) return
  if (!window.confirm(t('toast.batchResetConfirm', { count: selectedCodes.value.length }))) {
    return
  }
  saving.value = true
  try {
    const res = await batchOperateDevices({
      codes: selectedCodes.value,
      action: 'reset',
    })
    await refreshList()
    showToast(t('toast.batchResetDone', { count: res.count }))
  } catch (err: any) {
    showToast(err?.message || t('toast.batchResetFailed'))
  } finally {
    saving.value = false
  }
}

async function handleBatchSimple(action: 'clearOverride' | 'reload') {
  if (selectedCodes.value.length === 0) return
  saving.value = true
  try {
    const res = await batchOperateDevices({
      codes: selectedCodes.value,
      action,
    })
    await refreshList()
    showToast(
      action === 'reload'
        ? t('toast.batchReloaded', { count: res.count })
        : t('toast.batchOverrideCleared', { count: res.count })
    )
  } catch (err: any) {
    showToast(err?.message || t('toast.batchFailed'))
  } finally {
    saving.value = false
  }
}

function openBatchOverride() {
  batchOverride.value = createEmptyItem('text')
  setBatchExpireOffset(60)
  showBatchOverride.value = true
}

function closeBatchOverride() {
  showBatchOverride.value = false
  if (previewSource.value === 'override') {
    previewSource.value = 'playlist'
  }
}

function setBatchExpireOffset(minutes: number) {
  const d = new Date(Date.now() + minutes * 60 * 1000)
  batchExpireLocal.value = toLocalDatetimeInput(d.toISOString())
}

async function handleBatchSetOverride() {
  if (selectedCodes.value.length === 0) return
  saving.value = true
  try {
    const res = await batchOperateDevices({
      codes: selectedCodes.value,
      action: 'setOverride',
      overrideItem: batchOverride.value,
      overrideExpireAt: fromLocalDatetimeInput(batchExpireLocal.value),
    })
    recordLocalMaterials([batchOverride.value], 'recent')
    await refreshList()
    showToast(t('toast.batchOverridePushed', { count: res.count }))
  } catch (err: any) {
    showToast(err?.message || t('toast.batchOverrideFailed'))
  } finally {
    saving.value = false
  }
}

async function handleBatchMarquee() {
  if (selectedCodes.value.length === 0) return
  saving.value = true
  try {
    const res = await batchOperateDevices({
      codes: selectedCodes.value,
      action: 'setMarquee',
      marqueeText: batchMarquee.value,
    })
    await refreshList()
    showToast(
      batchMarquee.value.trim()
        ? t('toast.marqueeUpdated', { count: res.count })
        : t('toast.marqueeCleared', { count: res.count })
    )
  } catch (err: any) {
    showToast(err?.message || t('toast.marqueeFailed'))
  } finally {
    saving.value = false
  }
}

/* 单屏编辑操作 */
function enableOverride() {
  if (!draft.value) return
  draft.value.overrideItem = createEmptyItem('text')
  setExpireOffset(60)
}

function clearOverride() {
  if (!draft.value) return
  draft.value.overrideItem = null
  overrideExpireLocal.value = ''
}

function changeOverrideType(type: PlayItemType) {
  if (!draft.value) return
  draft.value.overrideItem = createEmptyItem(type)
}

function setExpireOffset(minutes: number) {
  const d = new Date(Date.now() + minutes * 60 * 1000)
  overrideExpireLocal.value = toLocalDatetimeInput(d.toISOString())
}

function setExpireToday18() {
  const d = new Date()
  d.setHours(18, 0, 0, 0)
  overrideExpireLocal.value = toLocalDatetimeInput(d.toISOString())
}

async function onUpload(ev: Event, item: Pick<PlayItem, 'url'>) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const res = await uploadMediaFile(file)
    item.url = res.url
    showToast(t('toast.uploadOk'))
  } catch (err: any) {
    showToast(err?.message || t('toast.uploadFailed'))
  } finally {
    input.value = ''
  }
}

async function onUploadBg(ev: Event, item: Pick<PlayItem, 'bgImage'>) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const res = await uploadMediaFile(file)
    item.bgImage = res.url
    showToast(t('toast.bgUploadOk'))
  } catch (err: any) {
    showToast(err?.message || t('toast.uploadFailed'))
  } finally {
    input.value = ''
  }
}

async function handleSave() {
  if (!draft.value) return
  saving.value = true
  try {
    const updated = await saveDevice(draft.value.code, {
      name: draft.value.name,
      group: draft.value.group,
      defaultItem: draft.value.defaultItem || null,
      marqueeText: draft.value.marqueeText,
      items: draft.value.items,
      overrideItem: draft.value.overrideItem,
      overrideExpireAt: draft.value.overrideItem
        ? fromLocalDatetimeInput(overrideExpireLocal.value)
        : null,
    })
    const idx = devices.value.findIndex((d) => d.code === updated.code)
    if (idx !== -1) devices.value[idx] = updated
    const usedItems: PlayItem[] = [...updated.items]
    if (updated.overrideItem) usedItems.push(updated.overrideItem)
    if (updated.defaultItem) usedItems.push(updated.defaultItem)
    recordLocalMaterials(usedItems, 'recent')
    selectSingle(updated.code)
    showToast(t('toast.savedAndPushed'))
  } catch (err: any) {
    showToast(err?.message || t('toast.saveFailed'))
  } finally {
    saving.value = false
  }
}

async function handleReload(code: string) {
  try {
    await reloadDevice(code)
    showToast(t('toast.reloadSent'))
  } catch (err: any) {
    showToast(err?.message || t('toast.sendFailed'))
  }
}

async function handleReset(code: string) {
  const label = draft.value?.name || code
  const defaultItem = draft.value?.defaultItem || null
  const hasDefault = Boolean(defaultItem && getMaterialFingerprint(defaultItem))
  const confirmText = hasDefault
    ? t('toast.resetConfirmDefault', { name: label, type: materialTypeLabel(defaultItem!.type) })
    : t('toast.resetConfirmStandby', { name: label })
  if (!window.confirm(confirmText)) {
    return
  }
  saving.value = true
  try {
    const updated = await resetDevice(code, hasDefault ? defaultItem : null)
    const idx = devices.value.findIndex((d) => d.code === updated.code)
    if (idx !== -1) devices.value[idx] = updated
    selectSingle(updated.code)
    showToast(hasDefault ? t('toast.resetDoneDefault') : t('toast.resetDoneStandby'))
  } catch (err: any) {
    showToast(err?.message || t('toast.resetFailed'))
  } finally {
    saving.value = false
  }
}

async function handleDelete(code: string) {
  if (!window.confirm(t('toast.deleteConfirm', { code }))) return
  try {
    await removeDevice(code)
    showToast(t('toast.deleted'))
    activeSingleCode.value = ''
    draft.value = null
    editMode.value = 'batch'
    await refreshList()
  } catch (err: any) {
    showToast(err?.message || t('toast.deleteFailed'))
  }
}

/* 新增屏幕 */
const showCreateModal = ref(false)
const newDevice = ref<{
  code: string
  name: string
  group: string
  defaultItem: PlayItem | null
}>({ code: '', name: '', group: 'Meeting Rooms', defaultItem: null })

async function handleCreate() {
  const code = newDevice.value.code
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 64)
  if (!code) {
    showToast(t('toast.codeRequired'))
    return
  }
  if (devices.value.some((d) => d.code === code)) {
    showToast(t('toast.codeDuplicate', { code }))
    return
  }
  try {
    const defaultItem =
      newDevice.value.defaultItem && getMaterialFingerprint(newDevice.value.defaultItem)
        ? newDevice.value.defaultItem
        : null
    const items: PlayItem[] = defaultItem ? [JSON.parse(JSON.stringify(defaultItem))] : []
    const created = await createDevice({
      code,
      name: newDevice.value.name.trim() || code,
      group: newDevice.value.group.trim() || 'Default',
      defaultItem,
      items,
    })
    if (defaultItem) recordLocalMaterials([defaultItem], 'recent')
    showCreateModal.value = false
    newDevice.value = { code: '', name: '', group: 'Meeting Rooms', defaultItem: null }
    await refreshList()
    selectSingle(created.code)
    showToast(t('toast.created'))
  } catch (err: any) {
    showToast(err?.message || t('toast.createFailed'))
  }
}

async function handleSetupPassword() {
  const pwd = setupPassword.value.trim()
  if (pwd.length < 4) {
    loginError.value = t('admin.errPwdShort')
    return
  }
  if (pwd !== setupPasswordConfirm.value.trim()) {
    loginError.value = t('admin.errPwdMismatch')
    return
  }
  loggingIn.value = true
  loginError.value = ''
  try {
    await setupAdminPassword(pwd)
    passwordInitialized.value = true
    authenticated.value = true
    setupPassword.value = ''
    setupPasswordConfirm.value = ''
    initializedSelection = false
    loadLocalMaterials()
    await Promise.all([refreshList(), refreshSettings()])
    runCheckUpdate(false)
  } catch (err: any) {
    loginError.value = err?.message || t('admin.errSetupFailed')
  } finally {
    loggingIn.value = false
  }
}

async function handleLogin() {
  const pwd = loginPassword.value.trim()
  if (!pwd) {
    loginError.value = t('admin.errPwdRequired')
    return
  }
  loggingIn.value = true
  loginError.value = ''
  try {
    await loginAdmin(pwd)
    authenticated.value = true
    loginPassword.value = ''
    initializedSelection = false
    loadLocalMaterials()
    await Promise.all([refreshList(), refreshSettings()])
    runCheckUpdate(false)
  } catch (err: any) {
    loginError.value = err?.message || t('admin.errWrongPwd')
  } finally {
    loggingIn.value = false
  }
}

async function handleLogout() {
  await logoutAdmin()
  authenticated.value = false
  loginPassword.value = ''
  loginError.value = ''
}

function handleUnauthorized() {
  authenticated.value = false
  loginError.value = t('admin.errExpired')
}

onMounted(async () => {
  window.addEventListener('screencast:unauthorized', handleUnauthorized)
  document.addEventListener('click', handleDocClick)
  window.addEventListener('keydown', handlePreviewKeydown)
  previewClockTimer = setInterval(() => {
    previewNowMs.value = Date.now()
  }, 1000)
  const authStatus = await checkAdminAuth()
  passwordInitialized.value = authStatus.initialized
  authenticated.value = authStatus.authenticated
  authChecked.value = true
  loadLocalMaterials()
  if (authenticated.value) {
    refreshList()
    refreshSettings()
    runCheckUpdate(false)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('screencast:unauthorized', handleUnauthorized)
  document.removeEventListener('click', handleDocClick)
  window.removeEventListener('keydown', handlePreviewKeydown)
  if (previewClockTimer) clearInterval(previewClockTimer)
})
</script>

<style scoped>
.login-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #1b283b 0%, #0f1726 100%);
  padding: 24px;
}

.login-card {
  width: min(380px, 100%);
  background: #ffffff;
  border-radius: 14px;
  padding: 32px 28px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.login-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.login-brand-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.login-brand h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #1e293b;
}

.login-sub {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}

.login-input {
  width: 100%;
  box-sizing: border-box;
}

.login-error {
  margin: -4px 0 0;
  font-size: 13px;
  color: #dc2626;
}

.login-btn {
  width: 100%;
  justify-content: center;
}

.login-footer {
  text-align: center;
  margin-top: 4px;
}

.admin-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f3f6fa;
  color: #1e293b;
}

.topbar {
  height: 58px;
  padding: 0 20px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.topbar-brand-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px 4px 6px;
  margin-left: -6px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.topbar-brand-btn:hover {
  background: #f8fafc;
  border-color: #e2e8f0;
}

.topbar-logo-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  border-radius: 6px;
}

.topbar-logo-wrap.is-dark-backdrop {
  padding: 3px 8px;
  background: #142033;
}

.topbar-brand-logo {
  max-height: 24px;
  max-width: 110px;
  width: auto;
  display: block;
  object-fit: contain;
}

.brand-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #2563eb;
}

.brand-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.brand-stat {
  margin-left: 8px;
  font-size: 13px;
  color: #64748b;
}

.topbar-actions {
  display: flex;
  gap: 8px;
}

.admin-body {
  flex: 1;
  min-height: 0;
  display: flex;
}

.sidebar {
  width: 290px;
  background: #ffffff;
  border-right: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.sidebar-filter {
  padding: 12px;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-dropdown {
  position: relative;
}

.group-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
}

.group-trigger-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-caret {
  font-size: 11px;
  color: #64748b;
  transition: transform 0.15s ease;
}

.group-caret.open {
  transform: rotate(180deg);
}

.group-menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 20;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.14);
  padding: 6px;
  max-height: 240px;
  overflow-y: auto;
}

.group-menu-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 6px;
  font-size: 11px;
  color: #64748b;
  border-bottom: 1px solid #f1f5f9;
  margin-bottom: 4px;
}

.group-menu-empty {
  padding: 12px 8px;
  text-align: center;
  font-size: 12px;
  color: #94a3b8;
}

.group-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 13px;
  color: #334155;
  cursor: pointer;
}

.group-option:hover {
  background: #f1f5f9;
}

.group-option-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-option-count {
  font-size: 11px;
  color: #94a3b8;
}

.sidebar-select-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.select-count {
  font-size: 12px;
  color: #475569;
}

.select-bar-ops {
  display: flex;
  gap: 6px;
}

.sidebar-tip {
  font-size: 11px;
  color: #94a3b8;
}

.device-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.device-item {
  padding: 11px 12px;
  border-radius: 10px;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.device-item:hover {
  background: #f8fafc;
}

.device-item.checked {
  background: #f0f7ff;
  border-color: #dbeafe;
}

.device-item.active {
  background: #eff6ff;
  border-color: #3b82f6;
}

.device-item-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.device-check {
  width: 15px;
  height: 15px;
  margin: 0;
  cursor: pointer;
  accent-color: #2563eb;
  flex-shrink: 0;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-dot.online {
  background: #22c55e;
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
}

.status-dot.offline {
  background: #cbd5e1;
}

.device-name {
  font-size: 14px;
  font-weight: 600;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 999px;
}

.badge-warn {
  background: #fef3c7;
  color: #b45309;
}

.device-item-meta {
  margin-top: 6px;
  padding-left: 23px;
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: #64748b;
}

.empty-sidebar,
.empty-workspace {
  padding: 32px 16px;
  text-align: center;
  color: #94a3b8;
  font-size: 14px;
}

.workspace {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.editor-wrap {
  max-width: 980px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 18px 20px;
}

.card-highlight {
  border-color: #f59e0b;
  background: #fffdf7;
}

.device-header-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.device-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.device-title-row h2 {
  margin: 0;
  font-size: 18px;
}

.mode-pill {
  font-size: 12px;
  padding: 2px 9px;
  border-radius: 999px;
  font-weight: 500;
}

.mode-batch {
  background: #dbeafe;
  color: #1d4ed8;
}

.mode-single {
  background: #f1f5f9;
  color: #475569;
}

.selected-chips {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.target-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 12px;
  color: #334155;
}

.mini-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.mini-dot.online {
  background: #22c55e;
}

.mini-dot.offline {
  background: #cbd5e1;
}

.code-chip {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 6px;
  background: #f1f5f9;
  color: #475569;
  font-family: monospace;
}

.status-pill {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
}

.status-pill.is-on {
  background: #dcfce7;
  color: #15803d;
}

.status-pill.is-off {
  background: #f1f5f9;
  color: #64748b;
}

.player-url-row {
  margin-top: 8px;
  font-size: 13px;
  color: #64748b;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.player-url-row code {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 2px 8px;
  border-radius: 6px;
  color: #334155;
}

.link-btn {
  background: none;
  border: none;
  color: #2563eb;
  cursor: pointer;
  font-size: 13px;
  padding: 0;
  text-decoration: none;
}

.device-header-btns {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.card-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #64748b;
}

.card-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.card-head-actions {
  display: flex;
  gap: 6px;
  flex-wrap: nowrap;
  align-items: center;
  flex-shrink: 0;
}

.card-head-actions .btn {
  white-space: nowrap;
  flex-shrink: 0;
}

.select-template {
  width: auto;
  max-width: 165px;
  flex-shrink: 0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: #475569;
}

.field-full {
  grid-column: 1 / -1;
}

.field-hint {
  font-size: 11px;
  color: #64748b;
  line-height: 1.4;
}

.input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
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

.input-sm {
  width: auto;
}

.input-num {
  width: 72px;
  padding: 5px 8px;
}

.select-sm {
  padding: 7px 10px;
}

.select-type {
  width: 150px;
  font-weight: 500;
}

.btn {
  padding: 7px 14px;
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

.btn-secondary {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #334155;
}

.btn-secondary:hover {
  background: #f1f5f9;
}

.btn-warning {
  background: #f59e0b;
  color: #fff;
}

.btn-warning:hover {
  background: #d97706;
}

.btn-danger-ghost {
  background: #fff;
  border-color: #fecaca;
  color: #dc2626;
}

.override-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.expire-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.expire-label {
  font-size: 13px;
  color: #475569;
}

.chip-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}

.chip-btn:hover {
  background: #f1f5f9;
}

.items-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-items {
  padding: 28px;
  border: 1px dashed #cbd5e1;
  border-radius: 10px;
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
}

.item-card {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px;
  background: #fafcff;
}

.item-card-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.item-index {
  font-size: 12px;
  font-weight: 700;
  color: #64748b;
  min-width: 24px;
}

.duration-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #475569;
}

.item-card-ops {
  margin-left: auto;
  display: flex;
  gap: 6px;
}

.icon-btn {
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}

.icon-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.icon-btn.danger {
  color: #dc2626;
  border-color: #fecaca;
}

.icon-btn.is-override-active {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #1d4ed8;
}

.item-card-default-ref {
  border-color: #bfdbfe;
  background: #f5f9ff;
}

.default-ref-body {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.default-ref-summary {
  font-size: 12px;
  color: #475569;
}

.default-ref-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.default-ref-chip {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
}

.default-ref-chip.has-default {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8;
}

.default-ref-chip.no-default {
  background: #f8fafc;
  border-color: #e2e8f0;
  color: #94a3b8;
}

.per-device-panel {
  margin-top: 12px;
  padding: 12px;
  border-radius: 8px;
  border: 1px dashed #93c5fd;
  background: #f8fbff;
}

.per-device-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #475569;
  margin-bottom: 10px;
}

.per-device-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.per-device-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.per-device-label {
  width: 140px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.per-device-name {
  font-size: 12px;
  font-weight: 600;
  color: #1e293b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.per-device-code {
  font-size: 11px;
  color: #64748b;
  font-family: monospace;
}

.per-device-inputs {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 6px;
}

.per-device-text-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.per-device-upload {
  padding: 6px 10px;
  font-size: 12px;
}

.item-fields {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.upload-row {
  display: flex;
  gap: 8px;
}

.upload-btn {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
}

.thumb-wrap {
  display: flex;
  align-items: flex-end;
}

.thumb-img {
  max-height: 74px;
  max-width: 140px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  object-fit: cover;
}

/* 弹窗 */
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(15, 23, 42, 0.48);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-mask-top {
  z-index: 60;
}

.default-item-section {
  padding-top: 4px;
}

.default-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.default-item-label {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
  margin-right: 8px;
}

.default-item-hint {
  font-size: 12px;
  color: #64748b;
}

.default-item-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.chip-danger {
  color: #dc2626;
  border-color: #fecaca;
}

.modal-card {
  width: min(500px, 100%);
  max-height: 90vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 14px;
  padding: 22px 24px;
}

.modal-card h3 {
  margin: 0 0 12px;
  font-size: 17px;
}

.modal-materials {
  width: min(820px, 100%);
}

.modal-qr {
  width: min(380px, 100%);
  text-align: center;
}

.modal-logo {
  width: min(460px, 100%);
}

.update-nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.update-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef4444;
}

.modal-update {
  width: min(500px, 100%);
}

.update-version-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  color: #334155;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.update-status {
  font-size: 12px;
  color: #64748b;
}

.update-status.is-new {
  color: #2563eb;
  font-weight: 600;
}

.update-status.is-latest {
  color: #16a34a;
  font-weight: 500;
}

.update-tip {
  margin: 12px 0 0;
  font-size: 12px;
  color: #64748b;
  line-height: 1.55;
}

.update-tip.is-warn {
  color: #b45309;
}

.update-tip code {
  padding: 1px 5px;
  border-radius: 4px;
  background: #f1f5f9;
  color: #334155;
}

.update-changelog {
  margin-top: 12px;
}

.update-changelog-title {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  margin-bottom: 6px;
}

.update-changelog-body {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 12px;
  color: #334155;
  max-height: 180px;
  overflow-y: auto;
  white-space: pre-wrap;
  font-family: inherit;
}

.update-cmd-box {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #0f172a;
  color: #e2e8f0;
  font-size: 12px;
}

.update-cmd-label {
  color: #94a3b8;
  margin-bottom: 6px;
}

.update-cmd-box code {
  color: #93c5fd;
  font-family: monospace;
}

.logo-preview-stage {
  margin-top: 14px;
  height: 112px;
  border-radius: 10px;
  background: radial-gradient(circle at 50% 25%, #243856 0%, #142033 60%, #0d1524 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.logo-preview-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px 22px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3);
}

.logo-preview-badge.no-bg {
  padding: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.logo-bg-toggle {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #334155;
  cursor: pointer;
  flex-wrap: wrap;
}

.logo-bg-hint {
  font-size: 11px;
  color: #64748b;
}

.logo-preview-img {
  max-height: 44px;
  max-width: 240px;
  width: auto;
  display: block;
}

.logo-preview-default {
  padding: 5px 14px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.2);
  border: 1px solid rgba(96, 165, 250, 0.35);
  color: #93c5fd;
  font-size: 13px;
  letter-spacing: 0.08em;
}

.qr-img-wrap {
  margin: 16px auto 12px;
  width: 240px;
  height: 240px;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.qr-img {
  width: 100%;
  height: 100%;
  display: block;
}

.qr-url-box {
  padding: 8px 10px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 12px;
  font-family: monospace;
  color: #334155;
  word-break: break-all;
}

.qr-warn {
  margin: 10px 0 0;
  font-size: 12px;
  color: #b45309;
  line-height: 1.45;
  text-align: left;
}

.qr-download-btn {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}

.material-modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.material-modal-head h3 {
  margin: 0;
}

.material-head-ops {
  display: flex;
  gap: 8px;
}

.material-add-box {
  margin-top: 14px;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid #dbeafe;
  background: #f8fbff;
}

.material-add-actions {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.material-filter-bar {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.material-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.chip-btn.is-active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.material-source-select {
  width: auto;
  min-width: 112px;
}

.material-grid {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.material-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #fafcff;
}

.material-thumb {
  width: 84px;
  height: 48px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
  background: #0f172a;
  display: flex;
  align-items: center;
  justify-content: center;
}

.material-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.material-thumb-text {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  text-align: center;
  font-size: 10px;
  font-weight: 600;
  overflow: hidden;
}

.material-thumb-badge {
  font-size: 11px;
  color: #cbd5e1;
}

.material-info {
  flex: 1;
  min-width: 0;
}

.material-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.material-type-pill {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: #e2e8f0;
  color: #334155;
  flex-shrink: 0;
}

.material-source-pill {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  flex-shrink: 0;
}

.material-source-pill.manual {
  background: #dbeafe;
  color: #1d4ed8;
}

.material-source-pill.recent {
  background: #f1f5f9;
  color: #64748b;
}

.material-name {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.material-sub {
  margin-top: 4px;
  font-size: 12px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.material-card-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.material-use-btn {
  padding: 5px 10px;
  font-size: 12px;
}

.modal-footer {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  padding: 10px 18px;
  border-radius: 999px;
  background: #0f172a;
  color: #fff;
  font-size: 13px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.28);
}

/* 实时预览小窗 */
.preview-dock {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 40;
}

.preview-collapsed-pill {
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid #334155;
  background: #0f172a;
  color: #f8fafc;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.28);
}

.preview-collapsed-pill:hover {
  background: #1e293b;
}

.preview-mini-card {
  width: 336px;
  border-radius: 12px;
  overflow: hidden;
  background: #0f172a;
  border: 1px solid rgba(148, 163, 184, 0.28);
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.34);
}

.preview-mini-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  background: #1e293b;
  color: #e2e8f0;
  font-size: 12px;
}

.preview-mini-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
}

.preview-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
}

.preview-tag {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.22);
  color: #cbd5e1;
  font-size: 11px;
}

.preview-tag.warn {
  background: rgba(245, 158, 11, 0.24);
  color: #fcd34d;
}

.preview-mini-ops {
  display: flex;
  align-items: center;
  gap: 4px;
}

.preview-mini-btn {
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
  font-size: 11px;
  cursor: pointer;
}

.preview-mini-btn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.preview-mini-btn.primary {
  background: #2563eb;
  border-color: #2563eb;
  color: #fff;
}

.preview-mini-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #101622;
  overflow: hidden;
  cursor: pointer;
}

.preview-hover-mask {
  position: absolute;
  inset: 0;
  z-index: 5;
  background: rgba(15, 23, 42, 0.36);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.18s ease;
}

.preview-hover-mask span {
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.24);
  color: #fff;
  font-size: 12px;
}

.preview-mini-stage:hover .preview-hover-mask {
  opacity: 1;
}

/* 预览画布通用内容 */
.pv-standby {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 12px;
  text-align: center;
  background: radial-gradient(circle at 50% 25%, #243856 0%, #142033 55%, #0d1524 100%);
  color: #eef3fa;
}

.pv-standby-logo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.94);
}

.pv-standby-logo-badge.no-bg {
  padding: 0;
  border-radius: 0;
  background: transparent;
}

.pv-standby-logo {
  height: 16px;
  width: auto;
  display: block;
}

.pv-standby-badge {
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.2);
  border: 1px solid rgba(96, 165, 250, 0.35);
  color: #93c5fd;
  font-size: 10px;
  letter-spacing: 0.06em;
}

.pv-standby-time {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: #f8fbff;
}

.pv-standby-date {
  font-size: 10px;
  color: #bfd1e8;
}

.pv-standby-title {
  font-size: 12px;
  font-weight: 500;
  color: #cbd5e1;
}

.pv-standby-fs {
  gap: clamp(14px, 2.4vh, 26px);
}

.pv-standby-fs .pv-standby-logo-badge {
  padding: clamp(10px, 1.4vh, 16px) clamp(20px, 2.6vw, 32px);
  border-radius: 14px;
}

.pv-standby-fs .pv-standby-logo {
  height: clamp(32px, 5vh, 56px);
}

.pv-standby-fs .pv-standby-time {
  font-size: clamp(56px, 11vw, 144px);
}

.pv-standby-fs .pv-standby-date {
  font-size: clamp(18px, 2.2vw, 32px);
}

.pv-standby-fs .pv-standby-title {
  font-size: clamp(22px, 2.6vw, 38px);
}

.pv-iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  background: #0f1726;
  pointer-events: none;
}

.pv-iframe-interactive {
  pointer-events: auto;
}

.pv-media {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #000;
  display: block;
}

.pv-media.fit-cover {
  object-fit: cover;
}

.pv-media.fit-contain {
  object-fit: contain;
}

.pv-empty-tip {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  font-size: 12px;
  background: #101622;
}

.pv-empty-fs {
  font-size: 18px;
}

.pv-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 18px;
}

.pv-text-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.36);
}

.pv-text-inner {
  position: relative;
  z-index: 2;
  max-width: 90%;
}

.pv-text-mini .pv-text-title {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  white-space: pre-wrap;
}

.pv-text-mini .pv-text-sub {
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.4;
}

.pv-text-fs {
  padding: clamp(32px, 6vw, 96px);
}

.pv-text-fs .pv-text-title {
  margin: 0;
  font-size: clamp(38px, 6vw, 88px);
  font-weight: 700;
  line-height: 1.24;
  white-space: pre-wrap;
}

.pv-text-fs .pv-text-sub {
  margin: 24px 0 0;
  font-size: clamp(20px, 2.4vw, 36px);
  line-height: 1.45;
}

.pv-marquee {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 4;
  background: rgba(15, 23, 42, 0.84);
  color: #ffe28a;
  overflow: hidden;
  white-space: nowrap;
}

.pv-marquee-mini {
  padding: 3px 8px;
  font-size: 11px;
  text-overflow: ellipsis;
}

.pv-marquee-fs {
  padding: 12px 0;
  font-size: clamp(18px, 2vw, 28px);
}

.pv-marquee-track {
  display: inline-block;
  padding-left: 100%;
  animation: pv-marquee-scroll 20s linear infinite;
}

@keyframes pv-marquee-scroll {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-100%);
  }
}

/* 全屏预览弹层 */
.preview-fs-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: #101622;
  display: flex;
  flex-direction: column;
}

.preview-fs-toolbar {
  position: fixed;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 210;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px);
  color: #f1f5f9;
  font-size: 13px;
  opacity: 0.86;
  transition: opacity 0.2s ease;
}

.preview-fs-toolbar:hover {
  opacity: 1;
}

.preview-fs-info {
  white-space: nowrap;
}

.preview-fs-ops {
  display: flex;
  align-items: center;
  gap: 6px;
}

.preview-fs-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.preview-fs-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.preview-fs-btn.close {
  background: #dc2626;
  border-color: #dc2626;
}

.preview-fs-stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
