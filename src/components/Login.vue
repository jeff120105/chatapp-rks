<script setup>
import { inject, ref, onMounted } from "vue"
import { useRouter } from "vue-router"
import socketManager from '../socketManager.js'

// #region global state
const userName = inject("userName")
// #endregion

// #region local variable
const router = useRouter()
const socket = socketManager.getInstance()
// #endregion

// #region reactive variable
const inputUserName = ref("")
const numberOfusers = ref(0)
// #endregion

// #region browser event handler
// 入室メッセージをクライアントに送信する
const onEnter = () => {
  // ユーザー名が入力されているかチェック
  if (inputUserName.value === ""){
    alert("ユーザー名を入力してください。")
  } else {
    // 入室伺いメッセージを送信
    socket.emit("askEvent", { userName: inputUserName.value })
  }
}
// #endregion

// #region lifecycle
onMounted(() => {
  registerSocketEvent()
  //現在のユーザー数をindex.jsに聞く
  socket.emit("howManyEvent")

})
// #endregion

// #region local methods
// イベント登録をまとめる
const registerSocketEvent = () => {
  // ユーザ名がOKなら実行
  socket.on("successEvent", () => {
    userName.value = inputUserName.value
    socket.emit("enterEvent", { userName: inputUserName.value })
    // チャット画面へ遷移
    router.push({ name: "chat" })
  })

  // ユーザ名がNGなら実行
  socket.on("nameConfrictEvent", () => {
    alert("このユーザ名は現在使われています。")
  })

  //現在のユーザ数を受信
  socket.on("howManyEvent", (num) => {
    console.log(num)
    console.log(numberOfusers.value)
    numberOfusers.value = num
    console.log(numberOfusers.value)
  })
}
// #endregion
</script>

<template>
  <div class="login-container">
    <!-- ヘッダー -->
    <div class="login-header">
      <h1>チームD 楽楽チャット</h1>
    </div>
    <!-- ログインカード -->
    <div class="login-card">
      <div class="card-header">
        <h2>ようこそ</h2>
        <p>チャットに参加するにはユーザー名を入力してください</p>
      </div>
      <div class="card-body">
        <div class="form-group">
          <label for="username">ユーザー名</label>
          <input
            id="username"
            type="text"
            v-model="inputUserName"
            placeholder="user"
            class="input-field"
            @keyup.enter="onEnter"
          />
        </div>
        <button
          type="button"
          @click="onEnter"
          class="btn-enter"
          :disabled="!inputUserName"
        >
          入室する →
        </button>
      </div>
      <div class="card-footer">
        <p class="info-text">
          <span class="status-dot"></span>
          現在 <strong>{{ numberOfusers }}</strong> 名がオンライン
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* コンテナ */
.login-container {
  min-height: 100vh;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px;
}

/* ヘッダー */
.login-header {
  text-align: center;
  margin-top: 60px;
  margin-bottom: 40px;
}

.login-header h1 {
  font-size: 32px;
  color: #2c3e50;
  margin: 0;
  font-weight: 600;
}

.subtitle {
  color: #7f8c8d;
  font-size: 14px;
  margin-top: 8px;
}

/* ログインカード */
.login-card {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.08);
  width: 100%;
  max-width: 400px;
  overflow: hidden;
}

.card-header {
  background: #2c3e50;
  color: white;
  padding: 24px;
  text-align: center;
}

.card-header h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 500;
}

.card-header p {
  margin: 8px 0 0;
  font-size: 14px;
  opacity: 0.9;
}

/* カードボディ */
.card-body {
  padding: 32px 24px;
}

.form-group {
  margin-bottom: 24px;
}

.form-group label {
  display: block;
  color: #2c3e50;
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 8px;
}

.input-field {
  width: 100%;
  padding: 12px 16px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 16px;
  transition: all 0.2s;
  box-sizing: border-box;
}

.input-field:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.1);
}

.input-field::placeholder {
  color: #bdc3c7;
}

/* 入室ボタン */
.btn-enter {
  width: 100%;
  padding: 14px 20px;
  background: #27ae60;
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-enter:hover:not(:disabled) {
  background: #229954;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(39, 174, 96, 0.2);
}

.btn-enter:disabled {
  background: #95a5a6;
  cursor: not-allowed;
  opacity: 0.6;
}

/* カードフッター */
.card-footer {
  background: #ecf0f1;
  padding: 16px 24px;
  border-top: 1px solid #ddd;
}

.info-text {
  margin: 0;
  color: #7f8c8d;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.status-dot {
  width: 8px;
  height: 8px;
  background: #4caf50;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

/* オンラインドットのアニメーション */
@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(76, 175, 80, 0.7);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(76, 175, 80, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(76, 175, 80, 0);
  }
}

/* タブレット対応 (768px以下) */
@media (max-width: 768px) {
  .login-container {
    padding: 15px;
  }
  
  .login-header {
    margin-top: 40px;
    margin-bottom: 30px;
  }
  
  .login-header h1 {
    font-size: 28px;
  }
  
  .login-card {
    max-width: 100%;
  }
  
  .card-header {
    padding: 20px;
  }
  
  .card-header h2 {
    font-size: 22px;
  }
  
  .card-body {
    padding: 24px 20px;
  }
}

/* スマホ対応 (480px以下) */
@media (max-width: 480px) {
  .login-container {
    padding: 10px;
  }
  
  .login-header {
    margin-top: 30px;
    margin-bottom: 20px;
  }
  
  .login-header h1 {
    font-size: 24px;
    line-height: 1.2;
  }
  
  .login-card {
    border-radius: 8px;
  }
  
  .card-header {
    padding: 16px;
  }
  
  .card-header h2 {
    font-size: 20px;
  }
  
  .card-header p {
    font-size: 13px;
    line-height: 1.4;
  }
  
  .card-body {
    padding: 20px 16px;
  }
  
  .form-group {
    margin-bottom: 20px;
  }
  
  .form-group label {
    font-size: 13px;
    margin-bottom: 6px;
  }
  
  .input-field {
    padding: 14px 12px;
    font-size: 16px; /* iOSでズームを防ぐため16px以上を維持 */
    border-radius: 8px;
  }
  
  .btn-enter {
    padding: 16px 20px;
    font-size: 16px;
    border-radius: 8px;
    min-height: 48px; /* タップしやすい最小サイズ */
  }
  
  .card-footer {
    padding: 12px 16px;
  }
  
  .info-text {
    font-size: 12px;
    gap: 6px;
  }
  
  .status-dot {
    width: 6px;
    height: 6px;
  }
}

/* 非常に小さなスマホ対応 (360px以下) */
@media (max-width: 360px) {
  .login-container {
    padding: 8px;
  }
  
  .login-header h1 {
    font-size: 22px;
  }
  
  .card-header {
    padding: 14px;
  }
  
  .card-header h2 {
    font-size: 18px;
  }
  
  .card-body {
    padding: 18px 14px;
  }
  
  .input-field {
    padding: 12px 10px;
  }
  
  .btn-enter {
    padding: 14px 16px;
  }
  
  .card-footer {
    padding: 10px 14px;
  }
}

/* 横向き表示の調整 */
@media (max-height: 600px) and (orientation: landscape) {
  .login-header {
    margin-top: 20px;
    margin-bottom: 15px;
  }
  
  .login-header h1 {
    font-size: 20px;
  }
  
  .card-header {
    padding: 16px;
  }
  
  .card-body {
    padding: 20px;
  }
}
</style>