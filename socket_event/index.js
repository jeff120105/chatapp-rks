const userList = {}                 // { userName: socket.id }
const messageReactions = {}         // { messageId: { yes:Set<userName>, no:Set<userName> } }

//今までのパブリックチャット保存
const chatList = [];

// 共有関数：履歴スナップショット（最新リアクション数を埋め込む）
function buildSnapshot() {
  return chatList.map(item => {
    if (typeof item === "string") return item
    const r = messageReactions[item.id]
    return {
      ...item,
      reactions: r ? { yes: r.yes.size, no: r.no.size } : item.reactions
    }
  })
}

export default (io, socket) => {
  //ログイン前にユーザーリストを送信する
  socket.on("askEvent", (data) => {
    if (data.userName in userList) {
      socket.emit("nameConfrictEvent")
    } else{
      socket.emit("successEvent")
    }
  })
  //ログイン前にユーザー数を送信する
  socket.on("howManyEvent", () => {
    console.log(Object.keys(userList).length)
    socket.emit("howManyEvent", Object.keys(userList).length)
  })
  
  // 入室
  socket.on("enterEvent", (data) => {
    socket.broadcast.emit("enterEvent", data)
    //ユーザリストの更新
    userList[data.userName] = socket.id;
    //それぞれのクライアントのユーザーリストの更新
    io.sockets.emit("userEvent",userList)
    //入室時チャット更新
    socket.emit("backEvent",buildSnapshot())
    userList[data.userName] = socket.id
    io.sockets.emit("userEvent", userList)
  })

  // 退室
  socket.on("exitEvent", (data) => {
    //ユーザーリストから削除
    delete userList[data.userName]
    //それぞれのクライアントのユーザリストの更新
    io.sockets.emit("userEvent",userList)
  })

  // 通常投稿（受け取り → id/timestamp/reactions を付与して配信）
  socket.on("publishEvent", (data) => {
    // data: { userName, text }
    const message = {
      id: Date.now() + "-" + Math.random().toString(36).slice(2),
      userName: data.userName,
      text: data.text,
      timestamp: new Date().toISOString(),
      reactions: { yes: 0, no: 0 }
    }
    io.sockets.emit("publishEvent", message)
      //publicチャットの保存
      chatList.push(message)
  })

  //定型文メッセージを送信する

  // 定型文テキストの配信（任意・文字列のまま）
  socket.on("textEvent", (data) => {
    io.sockets.emit("textEvent", data)
    //publicチャットの保存
    chatList.push(data)
  })

  // ダイレクトメッセージ
  socket.on("directEvent", (data) => {
    io.to(data.userID).emit("directEvent", data)
    socket.emit("directEvent",data)
  })  

  //ユーザーリスト更新用
  socket.on("userEvent",(data) => {
    socket.emit("userEvent",userList)
  })

  //publicチャット復帰用
  socket.on("backEvent", () => {
    socket.emit("backEvent", buildSnapshot())
  })


  // リアクション
  socket.on("reactionEvent", ({ messageId, type, user }) => {
    if (!messageReactions[messageId]) {
      messageReactions[messageId] = { yes: new Set(), no: new Set() }
    }
    const r = messageReactions[messageId]

    if (type === "yes") {
      r.no.delete(user)
      if (r.yes.has(user)) r.yes.delete(user)
      else r.yes.add(user)
    } else if (type === "no") {
      r.yes.delete(user)
      if (r.no.has(user)) r.no.delete(user)
      else r.no.add(user)
    }

    io.emit("reactionUpdate", {
      messageId,
      yes: r.yes.size,
      no : r.no.size
    })
  })
}