<script setup>
import { inject, ref, reactive, onMounted, watchEffect } from "vue"
import socketManager from '../socketManager.js'
import { useRouter } from "vue-router"

// #region global state
const userName = inject("userName") // Ref<string>
// #endregion

// #region local variable
const socket = socketManager.getInstance()
const router = useRouter()
// #endregion

// #region reactive variable
const canChat = ref(false)
const chatContent = ref("")
// chatList は「文字列（入退室・メモなど）」と「オブジェクト（通常投稿）」の混在を許容
// オブジェクト: { id, userName, text, timestamp, reactions:{yes, no} }
const chatList = reactive([])
// #endregion

//ユーザとIDを対応付
//例A:sfasdfwerwer3344
const userList = ref({});
//privateパネルの表示非表示
const isDirectVisible = ref(false)
//privateパネルを表示し、userListを参照して選択
const toggleDirect = () => {
  isDirectVisible.value = !isDirectVisible.value
}

// 定型文パネル表示切替
const isTemplateVisible = ref(false)
const toggleTemplate = () => { isTemplateVisible.value = !isTemplateVisible.value }

const templates = [
  { title: "欠勤連絡（当日）", text: "お疲れ様です、〇〇です。本日、欠勤させていただきます。急なご連絡となり申し訳ございません。よろしくお願いいたします。", dayflag: false },
  { title: "遅刻連絡",       text: "お疲れ様です、〇〇です。本日のシフトですが、遅れて到着いたします。ご迷惑をおかけして申し訳ございません。", dayflag: false },
  { title: "欠勤連絡",       text: "お疲れ様です、〇〇です。△月△日（〇）のシフトを欠勤させていただきたいです。よろしくお願いいたします。", dayflag: true },
  { title: "シフト交代",     text: "お疲れ様です、〇〇です。△月△日（〇）のシフトについて都合がつかなくなってしまいました。どなたか代わって頂ける方いませんか。", dayflag: true },
  { title: "ヘルプ申請",   text: "お疲れ様です、〇〇です。△月△日（〇）のシフトについて、人数が足りません。出勤可能な方はいらっしゃいますか？ご協力いただけますと幸いです。",dayflag: true },
]

const templateDate = reactive({}) // 各テンプレの選択日付を保存（key: index -> 'YYYY-MM-DD'）

// #region 日付ユーティリティ
const weekdayJP = (d) => ["日","月","火","水","木","金","土"][d.getDay()]
const formatJPDate = (yyyy_mm_dd) => {
  if (!yyyy_mm_dd) return ""
  const d = new Date(yyyy_mm_dd + "T00:00:00")
  const m = d.getMonth() + 1
  const day = d.getDate()
  return `${m}月${day}日（${weekdayJP(d)}）`
}
const todayJST = () => {
  const tz = new Date().getTimezoneOffset() * 60000
  return new Date(Date.now() - tz).toISOString().slice(0, 10)
}
// テンプレのプレースホルダー置換
const fillPlaceholders = (text, { dateStr } = {}) => {
  let s = text.replaceAll("〇〇", userName.value ?? "自分")
  if (dateStr) {
    const jp = formatJPDate(dateStr)
    if (jp) s = s.replaceAll("△月△日（〇）", jp)
  }
  return s
}
// テンプレ挿入（本文へ）
const onInsertTemplate = (t, index) => {
  const dateStr = t.dayflag ? (templateDate[index] || todayJST()) : undefined
  chatContent.value = fillPlaceholders(t.text, { dateStr })
  isTemplateVisible.value = false
}
// #endregion

// #region 投稿・リアクション・DM
const onPublish = () => {
  const text = chatContent.value?.trim()
  if (!text) return
  // サーバ側で id/timestamp/reactions を付与して全員に配信
  socket.emit("publishEvent", { userName: userName.value, text })
  chatContent.value = ""
}
const voteMessage = (id, type) => {
  socket.emit("reactionEvent", { messageId: id, type, user: userName.value })
}

// 退室メッセージをサーバに送信する
const onExit = () => {
  socket.emit("exitEvent", { userName: userName.value })
}
const onMemo = () => {
  const now = nowJSTString()
  chatList.push(`${userName.value}さんのメモ（${now}）：\n${chatContent.value}`)
  chatContent.value = ""
}
// クイック定型（任意）
const onText1 = () => {
  const now = nowJSTString()
  socket.emit("textEvent", `${userName.value}さん（${now}）：\nお疲れ様です。承知いたしました。`)
}
const onText2 = () => {
  const now = nowJSTString()
  socket.emit("textEvent", `${userName.value}さん（${now}）：\nありがとうございます。`)
}
// #endregion

// #region ソケットイベント登録
const registerSocketEvent = () => {
  // HMR多重登録対策：同名イベントを一度クリア
  ["enterEvent","exitEvent","publishEvent","textEvent","directEvent","userEvent","reactionUpdate"].forEach(ev => socket.off(ev))

  // 入室・退室（表示は文字列）
  socket.on("enterEvent", (data) => {
    chatList.push(`${data.userName}さんが入室しました`)
  })
  socket.on("exitEvent", (data) => {
    chatList.push(`${data.userName}さんが退室しました`)
  })

  // 通常投稿（オブジェクトで来る）
  socket.on("publishEvent", (msg) => {
    // msg: { id, userName, text, timestamp, reactions:{yes,no} }
    chatList.push(msg)
  })

  // テキスト配信（文字列で来る想定）
  socket.on("textEvent", (data) => {
    chatList.push(data)
  })

  // リアクションの集計更新
  socket.on("reactionUpdate", ({ messageId, yes, no }) => {
    const target = chatList.find(m => typeof m !== "string" && m.id === messageId)
    if (target) {
      target.reactions.yes = yes
      target.reactions.no  = no
    }
  })

  //DMから復帰時にchatListの更新
  socket.on("backEvent",(data) => {
    Object.assign(chatList, data)
  })
  // 接続ユーザー一覧更新
  socket.on("userEvent", (data) => {
    userList.value = data
  })
}

onMounted(registerSocketEvent)
// #endregion

// #region 入力のバリデーション
const INVISIBLE_WS = /[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\u200B-\u200D\uFEFF]/g
const hasContentStrict = () => /\S/.test(chatContent.value.replace(INVISIBLE_WS, ''))
watchEffect(() => { canChat.value = hasContentStrict() })
// #endregion

// #region 日時表示
function nowJSTString () {
  return new Intl.DateTimeFormat('ja-JP', {
    dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Tokyo'
  }).format(new Date())
}
// #endregion
</script>

<template>
  <div class="chat-container">
    <!-- ヘッダー -->
    <header class="header">
      <h1>チャットルーム</h1>
      <div class="user-info">
        <button @click="toggleDirect" class="btn-insert">DM</button>
        <span class="status-dot"></span>
        {{ userName }}さん
      </div>
    </header>
    <!-- メイン -->
    <main class="main-content">
      <!-- 履歴 -->
      <div class="chat-history">
        <div v-if="chatList.length === 0" class="empty-message">まだメッセージがありません</div>
        <div v-else class="message-list">
          <div
            class="message"
            v-for="(chat, i) in chatList"
            :key="typeof chat === 'string' ? i : chat.id"
            :class="{
              'message-mine': typeof chat === 'string'
                ? chat.includes(`${userName}さん`)
                : chat.userName === userName,
              'message-others': typeof chat === 'string'
                ? !chat.includes(`${userName}さん`)
                : chat.userName !== userName
            }"
          >
            <!-- 文字列メッセージ（入退室・メモ・定型通知など） -->
            <template v-if="typeof chat === 'string'">
              <span class="message-text">{{ chat }}</span>
            </template>
            <!-- オブジェクトメッセージ（通常投稿＋リアクション） -->
            <template v-else>
              <div class="message-text">
                <strong>{{ chat.userName }}さん</strong>
                <span v-if="chat.timestamp">（{{ new Date(chat.timestamp).toLocaleString('ja-JP') }}）</span>：
                <br />
                {{ chat.text }}
              </div>
              <!-- 右下リアクション -->
              <div class="reactions-inline">
                <button class="btn-reaction-inline" @click="voteMessage(chat.id, 'yes')">
                  👍 {{ chat.reactions?.yes ?? 0 }}
                </button>
                <button class="btn-reaction-inline" @click="voteMessage(chat.id, 'no')">
                  👎 {{ chat.reactions?.no ?? 0 }}
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
      <!-- privateパネル（サイドパネル） -->
      <aside v-if="isDirectVisible" class="template-sidebar">
        <div class="sidebar-header">
          <h3>ユーザー一覧</h3>
          <button @click="toggleDirect" class="close-btn">✕</button>
        </div>
        <div class="sidebar-content">
          <div v-for="(id, name) in userList" :key="id" class="template-item">
            <div class="template-info">
              <strong>{{ name }}</strong>
            </div>
            <button @click="DM = name; isDirectVisible = false; chatContent = '';router.push({name:'private',query:{to:name,ID:id}})" class="btn-insert">選択</button>
          </div>
        </div>
      </aside>
      <!-- 定型文パネル（サイドパネル） -->
      <aside v-if="isTemplateVisible" class="template-sidebar">
        <div class="sidebar-header">
          <h3>定型文一覧</h3>
          <button @click="toggleTemplate" class="close-btn">✕</button>
        </div>
        <div class="sidebar-content">
          <div v-for="(t, i) in templates" :key="i" class="template-item">
            <div class="template-info">
              <strong>{{ t.title }}</strong>
              <div v-if="t.dayflag" class="date-input">
                <label>日付：</label>
                <input type="date" v-model="templateDate[i]" />
                <span v-if="templateDate[i]" class="date-display">
                  {{ formatJPDate(templateDate[i]) }}
                </span>
              </div>
            </div>
            <button @click="onInsertTemplate(t, i)" class="btn-insert">本文へ挿入</button>
          </div>
        </div>
      </aside>
    </main>
    <!-- 入力フッター -->
    <footer class="input-area">
      <textarea
        v-model="chatContent"
        placeholder="メッセージを入力..."
        rows="3"
        class="input-field"
      ></textarea>
      <div class="button-group">
        <div class="left-buttons">
          <button @click="onText1" class="btn btn-outline">お疲れ様です。承知いたしました。</button>
          <button @click="onText2" class="btn btn-outline">ありがとうございます。</button>
          <button @click="toggleTemplate" class="btn btn-outline">定型文一覧</button>
        </div>
        <div class="right-buttons">
          <button @click="onMemo" :disabled="!canChat" class="btn btn-secondary" :class="{disabled: !canChat}">
            メモ
          </button>
          <button @click="onPublish" :disabled="!canChat" class="btn btn-primary" :class="{disabled: !canChat}">
            送信
          </button>
        </div>
      </div>
      <router-link to="/" class="exit-link">
        <button @click="onExit" class="btn btn-exit">退室する</button>
      </router-link>
    </footer>
  </div>
</template>

<style scoped>
/* レイアウト */
.chat-container { 
  display: flex; 
  flex-direction: column; 
  height: 100vh; 
  background: #f5f5f5; 
}

.header { 
  display: flex; 
  justify-content: space-between; 
  align-items: center; 
  padding: 12px 20px; 
  background: #2c3e50; 
  color: white; 
  box-shadow: 0 2px 4px rgba(0,0,0,0.1); 
}

.header h1 { 
  font-size: 18px; 
  margin: 0; 
}

.user-info { 
  display: flex; 
  align-items: center; 
  gap: 8px; 
  font-size: 14px; 
}

.status-dot { 
  width: 8px; 
  height: 8px; 
  background: #4caf50; 
  border-radius: 50%; 
  animation: pulse 2s infinite; 
}

.main-content { 
  flex: 1; 
  display: flex; 
  overflow: hidden; 
  position: relative; 
}

.chat-history { 
  flex: 1; 
  padding: 20px; 
  overflow-y: auto; 
  background: white; 
  margin: 10px; 
  border-radius: 8px; 
}

.empty-message { 
  text-align: center; 
  color: #999; 
  padding: 40px; 
}

.message-list { 
  display: flex; 
  flex-direction: column; 
  gap: 12px; 
}

.message { 
  padding: 10px 12px; 
  background: #e8f5e9; 
  border-radius: 8px; 
  max-width: 70%; 
  position: relative; 
}

.message-mine { 
  align-self: flex-end; 
  background: #3498db; 
  color: white; 
  margin-left: auto; 
  border-bottom-right-radius: 3px; 
}

.message-mine .message-text { 
  color: white; 
}

.message-others { 
  align-self: flex-start; 
  background: #ecf0f1; 
  border-bottom-left-radius: 3px; 
}

.message-text { 
  display: block; 
  white-space: pre-wrap; 
  color: #333; 
  font-size: 14px; 
}

/* 投稿バブルの右下リアクション */
.reactions-inline { 
  margin-top: 6px; 
  display: flex; 
  gap: 6px; 
  justify-content: flex-end; 
  font-size: 12px; 
}

.btn-reaction-inline { 
  border: 0; 
  padding: 2px 8px; 
  border-radius: 12px; 
  background: rgba(0,0,0,0.06); 
  cursor: pointer; 
}

.btn-reaction-inline:hover { 
  background: rgba(0,0,0,0.12); 
}

/* サイドパネル（定型文） */
.template-sidebar { 
  position: absolute; 
  right: 0; 
  top: 0; 
  bottom: 0; 
  width: 350px; 
  background: white; 
  box-shadow: -2px 0 8px rgba(0,0,0,0.1); 
  display: flex; 
  flex-direction: column; 
  z-index: 10; 
}

.sidebar-header { 
  display: flex; 
  justify-content: space-between; 
  align-items: center; 
  padding: 15px; 
  background: #ecf0f1; 
  border-bottom: 1px solid #ddd; 
}

.sidebar-header h3 { 
  font-size: 16px; 
  margin: 0; 
}

.close-btn { 
  background: none; 
  border: none; 
  font-size: 20px; 
  cursor: pointer; 
  color: #7f8c8d; 
  padding: 0 5px; 
}

.close-btn:hover { 
  color: #2c3e50; 
}

.sidebar-content { 
  flex: 1; 
  overflow-y: auto; 
  padding: 15px; 
}

.template-item { 
  display: flex; 
  justify-content: space-between; 
  align-items: start; 
  padding: 12px; 
  margin-bottom: 10px; 
  background: #f8f9fa; 
  border-radius: 6px; 
  border: 1px solid #e0e0e0; 
}

.template-info { 
  flex: 1; 
}

.template-info strong { 
  display: block; 
  margin-bottom: 8px; 
  color: #2c3e50; 
  font-size: 14px; 
}

.date-input { 
  display: flex; 
  align-items: center; 
  gap: 8px; 
  font-size: 13px; 
  flex-wrap: wrap; 
}

.date-input label { 
  color: #666; 
}

.date-input input { 
  padding: 4px 8px; 
  border: 1px solid #ddd; 
  border-radius: 4px; 
  font-size: 13px; 
}

.date-display { 
  color: #3498db; 
  font-weight: 500; 
}

.btn-insert { 
  padding: 6px 12px; 
  background: #3498db; 
  color: white; 
  border: none; 
  border-radius: 4px; 
  cursor: pointer; 
  font-size: 13px; 
  white-space: nowrap; 
}

.btn-insert:hover { 
  background: #2980b9; 
}

/* 入力エリア */
.input-area { 
  padding: 15px; 
  background: white; 
  border-top: 1px solid #ddd; 
}

.input-field { 
  width: 100%; 
  padding: 10px; 
  border: 1px solid #ddd; 
  border-radius: 6px; 
  font-size: 14px; 
  resize: none; 
  font-family: inherit; 
  box-sizing: border-box;
}

.input-field:focus { 
  outline: none; 
  border-color: #3498db; 
}

.button-group { 
  display: flex; 
  justify-content: space-between; 
  margin-top: 10px; 
}

.left-buttons, .right-buttons { 
  display: flex; 
  gap: 8px; 
}

.btn { 
  padding: 8px 16px; 
  border-radius: 4px; 
  font-size: 14px; 
  cursor: pointer; 
  border: none; 
  transition: background-color 0.2s; 
}

.btn-outline { 
  background: white; 
  border: 1px solid #ddd; 
  color: #333; 
}

.btn-outline:hover { 
  background: #f5f5f5; 
}

.btn-secondary { 
  background: #ecf0f1; 
  color: #2c3e50; 
}

.btn-secondary:hover:not(.disabled) { 
  background: #d5dbde; 
}

.btn-primary { 
  background: #27ae60; 
  color: white; 
}

.btn-primary:hover:not(.disabled) { 
  background: #229954; 
}

.btn-exit { 
  background: #e74c3c; 
  color: white; 
  margin-top: 8px; 
  width: auto; 
  min-width: 80px;
  max-width: 150px; 
  padding: 8px 12px;
}

.btn-exit:hover { 
  background: #c0392b; 
}

.disabled { 
  opacity: 0.5; 
  cursor: not-allowed; 
}

.exit-link { 
  text-decoration: none; 
  display: inline-block; 
  margin-top: 8px; 
}

/* オンラインドットのアニメーション */
@keyframes pulse {
  0% { box-shadow: 0 0 0 0 rgba(76,175,80,0.7); }
  70% { box-shadow: 0 0 0 8px rgba(76,175,80,0); }
  100% { box-shadow: 0 0 0 0 rgba(76,175,80,0); }
}

/* タブレット対応 (768px以下) */
@media (max-width: 768px) {
  .header {
    padding: 10px 15px;
  }
  
  .header h1 {
    font-size: 16px;
  }
  
  .user-info {
    font-size: 13px;
    gap: 6px;
  }
  
  .chat-history {
    margin: 8px;
    padding: 15px;
  }
  
  .message {
    max-width: 85%;
    padding: 8px 10px;
  }
  
  .message-text {
    font-size: 13px;
  }
  
  .template-sidebar {
    width: 300px;
  }
  
  .input-area {
    padding: 12px;
  }
  
  .input-field {
    font-size: 16px; /* iOSでズームを防ぐ */
  }
  
  .btn {
    padding: 10px 12px;
    font-size: 13px;
  }
}

/* スマホ対応 (480px以下) */
@media (max-width: 480px) {
  .header {
    padding: 8px 12px;
  }
  
  .header h1 {
    font-size: 15px;
  }
  
  .user-info {
    font-size: 12px;
    gap: 4px;
  }
  
  .btn-insert {
    font-size: 11px;
    padding: 4px 8px;
  }
  
  .chat-history {
    margin: 5px;
    padding: 10px;
  }
  
  .message {
    max-width: 90%;
    padding: 8px 10px;
  }
  
  .message-text {
    font-size: 13px;
  }
  
  .empty-message {
    padding: 30px;
    font-size: 14px;
  }
  
  /* サイドパネルをフルスクリーンに */
  .template-sidebar {
    width: 100%;
    left: 0;
    right: 0;
  }
  
  .sidebar-header {
    padding: 12px;
  }
  
  .sidebar-header h3 {
    font-size: 15px;
  }
  
  .sidebar-content {
    padding: 12px;
  }
  
  .template-item {
    flex-direction: column;
    gap: 10px;
    align-items: stretch;
    padding: 10px;
  }
  
  .template-info {
    margin-bottom: 0;
  }
  
  .template-info strong {
    font-size: 13px;
  }
  
  .date-input {
    font-size: 12px;
    gap: 6px;
  }
  
  .date-input input {
    font-size: 12px;
    padding: 3px 6px;
  }
  
  /* 入力エリアの調整 */
  .input-area {
    padding: 10px;
  }
  
  .input-field {
    font-size: 16px;
    padding: 12px 10px;
  }
  
  .button-group {
    flex-direction: column;
    gap: 10px;
    margin-top: 8px;
  }
  
  .left-buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  
  .left-buttons .btn:last-child {
    grid-column: 1 / -1;
  }
  
  .right-buttons {
    justify-content: center;
    gap: 10px;
  }
  
  .btn {
    padding: 12px 8px;
    font-size: 13px;
    min-height: 44px; /* タップしやすいサイズ */
  }
  
  .btn-exit {
    padding: 14px;
    font-size: 14px;
    margin-top: 6px;
  }
  
  /* リアクションボタンの調整 */
  .btn-reaction-inline {
    padding: 4px 10px;
    font-size: 12px;
    min-height: 32px;
  }
}

/* 小さなスマホ対応 (360px以下) */
@media (max-width: 360px) {
  .header {
    padding: 6px 10px;
  }
  
  .header h1 {
    font-size: 14px;
  }
  
  .user-info {
    font-size: 11px;
  }
  
  .btn-insert {
    font-size: 10px;
    padding: 3px 6px;
  }
  
  .chat-history {
    margin: 3px;
    padding: 8px;
  }
  
  .message {
    padding: 6px 8px;
  }
  
  .message-text {
    font-size: 12px;
  }
  
  .input-area {
    padding: 8px;
  }
  
  .left-buttons {
    grid-template-columns: 1fr;
    gap: 4px;
  }
  
  .btn {
    padding: 10px 6px;
    font-size: 12px;
  }
  
  .sidebar-content {
    padding: 8px;
  }
  
  .template-item {
    padding: 8px;
  }
}

/* 横向き表示の調整 */
@media (max-height: 600px) and (orientation: landscape) {
  .header {
    padding: 6px 15px;
  }
  
  .header h1 {
    font-size: 14px;
  }
  
  .chat-history {
    margin: 5px;
    padding: 10px;
  }
  
  .input-area {
    padding: 8px;
  }
  
  .input-field {
    rows: 2;
  }
  
  .empty-message {
    padding: 20px;
  }
  
  .button-group {
    margin-top: 6px;
  }
  
  .btn {
    padding: 8px 12px;
    font-size: 12px;
  }
}
</style>