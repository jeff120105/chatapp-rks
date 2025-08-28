<script setup>
import { inject, ref, reactive, onMounted, watchEffect, onRenderTriggered } from "vue"
import socketManager from '../socketManager.js'
import { useRoute } from 'vue-router'
const route = useRoute()
const toUser = ref(route.query.to)
const toId   = ref(route.query.ID)



// #region global state
const userName = inject("userName")
// #endregion

// #region local variable
const socket = socketManager.getInstance()
// #endregion

// #region reactive variable
const canChat = ref(false)
const chatContent = ref("")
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

// 定型文パネルの表示・非表示
const isTemplateVisible = ref(false)
const toggleTemplate = () => {
  isTemplateVisible.value = !isTemplateVisible.value
}
const templates = [
 { title: "欠勤連絡（当日）", text: "お疲れ様です、〇〇です。本日、欠勤させていただきます。急なご連絡となり申し訳ございません。よろしくお願いいたします。",dayflag : false },
  { title: "遅刻連絡", text: "お疲れ様です、〇〇です。本日のシフトですが、遅れて到着いたします。ご迷惑をおかけして申し訳ございません。", dayflag : false },
  { title: "欠勤連絡", text: "お疲れ様です、〇〇です。△月△日（〇）のシフトを欠勤させていただきたいです。よろしくお願いいたします。",dayflag : true},
 { title: "シフト変更依頼", text: "お疲れ様です、〇〇です。△月△日（〇）のシフトについて都合がつかなくなってしまいました。可能であれば他日に振り替えをお願いできますでしょうか。",dayflag : true },
]
const templateDate = reactive({})
const weekdayJP = (d) => ["日","月","火","水","木","金","土"][d.getDay()]
const formatJPDate = (yyyy_mm_dd) => {
 if (!yyyy_mm_dd) return ""  
  const d = new Date(yyyy_mm_dd + "T00:00:00")
  const m = d.getMonth() + 1
  const day = d.getDate()
  return `${m}月${day}日（${weekdayJP(d)}）`
}
const todayJST = () => {
  const d = new Date()
  const tz = d.getTimezoneOffset() * 60000
  return new Date(Date.now() - tz).toISOString().slice(0,10)
}
//定型文に名前と日付を挿入する
const fillPlaceholders = (text, { dateStr } = {}) => {
 let s = text.replaceAll("〇〇", userName.value ?? "自分")
  if (dateStr) {
   const jp = formatJPDate(dateStr)
   if (jp) {
      s = s.replaceAll("△月△日（〇）", jp)
    }
  }
  return s
}
const onInsertTemplate = (t, index) => {
  const dateStr = t.dayflag ? (templateDate[index] || todayJST()) : undefined
  chatContent.value = fillPlaceholders(t.text, { dateStr })
  isTemplateVisible.value = false
}

// #region lifecycle
onMounted(() => {
  registerSocketEvent()
  socket.emit("directEvent",{userID:toId.value,chatContent:`${userName.value}さんが入室しました`,userName:userName.value})
})
// #endregion

// #region browser event handler
// 投稿メッセージをサーバに送信する
const onPublish = () => {
  const now = nowJSTString()
  socket.emit("publishEvent",`${userName.value}さん (${now}):\n ${chatContent.value}`)

  // 入力欄を初期化
  chatContent.value = ""
  
}

//ユーザリストの更新リクエスト
const backToChat = () => {
  socket.emit("userEvent")
  socket.emit("backEvent")
}


// 退室メッセージをサーバに送信する
const onExit = () => {
  socket.emit("exitEvent", { userName: userName.value })
}

// メモを画面上に表示する
const onMemo = () => {
  // メモの内容を表示
  const now = nowJSTString()
  chatList.push(`${userName.value}さんのメモ (${now}):\n ${chatContent.value}`)
  // 入力欄を初期化
  chatContent.value = ""
}
// #endregion
//定型文を画面上に表示する
const onText = () => {
  // 定型文の内容を表示
  const now = nowJSTString()
  socket.emit("directEvent",{userID:toId.value,chatContent:'お疲れ様です。よろしくお願いします。',userName:userName.value})

}

const onText2 = () => {
  // 定型文の内容を表示
  const now = nowJSTString()
  socket.emit("directEvent",{userID:toId.value,chatContent:'ありがとうございます。',userName:userName.value})
}

const onDirect = () => {
  //送信先のソケットid，チャット内容，相手先の名前を送信
  socket.emit("directEvent",{userID:toId.value,chatContent:chatContent.value,userName:userName.value})

  chatContent.value = ""
}

// 定型文の内容をの内容をchatContentに表示する
const onTextContent = () => {
  chatContent.value = "お疲れ様です。よろしくお願いします。"
}
const onTextContent2 = () => {
  chatContent.value = "お世話になっております。よろしくお願いいたします。"
}
// #region socket event handler
// サーバから受信した入室メッセージ画面上に表示する
const onReceiveEnter = (data) => {
  chatList.push()
}

// サーバから受信した退室メッセージを受け取り画面上に表示する
const onReceiveExit = (data) => {
  chatList.push()
}

// サーバから受信した投稿メッセージを画面上に表示する
const onReceivePublish = (data) => {
  chatList.push()
}
// #endregion

// #region local methods
// イベント登録をまとめる
const registerSocketEvent = () => {


  //Dmイベント管理
  socket.on("directEvent",(data) => {

    //自分自身，または開いている画面の相手からのチャットであればチャットリストに送信
    if (data.userName === toUser.value || data.userName === userName.value){
      const now = nowJSTString()
      chatList.push(`${data.userName}さん (${now}):\n${data.chatContent}`)
    } 

  })
  //userListの更新
  socket.on("userEvent",(data) => {
    userList.value = data;
    console.log(userList.value);
  })

}
// #endregion

//入力に空白・空行以外が含まれているか
const INVISIBLE_WS = /[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\u200B-\u200D\uFEFF]/g
const hasContentStrict = () => {
  const cleaned = chatContent.value.replace(INVISIBLE_WS, '')
  return /\S/.test(cleaned)
}
watchEffect(() => {
  canChat.value = hasContentStrict()
})

//日付の取得
function nowJSTString() {       // 画面表示向け（JST）
  return new Intl.DateTimeFormat('ja-JP', {
    dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Tokyo'
  }).format(new Date());
}
</script>

<template>
  <div class="chat-container">
    <!-- ヘッダー -->
    <header class="header">
      <h1>{{ toUser }}さん</h1>
      <div class="user-info">
        <router-link to="/chat/">
          <button @click="backToChat" class="btn-insert">back</button>
        </router-link>
        <span class="status-dot"></span>
        {{ userName }}さん
      </div>
    </header>

    <!-- メインコンテンツ -->
    <main class="main-content">
      <!-- チャット履歴 -->
      <div class="chat-history">
        <div v-if="chatList.length === 0" class="empty-message">
          まだメッセージがありません
        </div>
        <div v-else class="message-list">
          <div 
            class="message" 
            v-for="(chat, i) in chatList" 
            :key="i"
            :class="{ 
              'message-mine': chat.includes(`${userName}さん`), 
              'message-others': !chat.includes(`${userName}さん`) 
            }"
          >
            <span class="message-text">{{ chat }}</span>
          </div>
        </div>
      </div>
      <!-- privateパネル（サイドパネル）  -->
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
            <button @click="DM = name; isDirectVisible = false; chatContent = ''" class="btn-insert">選択</button>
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
                <input type="date" v-model="templateDate[i]">
                <span v-if="templateDate[i]" class="date-display">
                  {{ formatJPDate(templateDate[i]) }}
                </span>
              </div>
            </div>
            <button @click="onInsertTemplate(t, i)" class="btn-insert">挿入</button>
          </div>
        </div>
      </aside>
    </main>

    <!-- 入力エリア（フッター） -->
    <footer class="input-area">
      <textarea 
        v-model="chatContent"
        placeholder="メッセージを入力..."
        rows="3"
        class="input-field"
      ></textarea>
      <div class="button-group">
        <div class="left-buttons">
          <button @click="onText" class="btn btn-outline">お疲れ様です。よろしくお願いします。</button>
          <button @click="onText2" class="btn btn-outline">ありがとうございます。</button>
          <button @click="toggleTemplate" class="btn btn-outline">定型文一覧</button>
        </div>
        <div class="right-buttons">
          <button 
            @click="onMemo" 
            :disabled="!canChat"
            class="btn btn-secondary"
            :class="{disabled: !canChat}"
          >メモ</button>
          <button 
            @click="onDirect"
            :disabled="!canChat"
            class="btn btn-primary"
            :class="{disabled: !canChat}"
          >送信</button>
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
  background: #F59E0B; 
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