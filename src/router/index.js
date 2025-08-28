import { createRouter, createWebHistory } from "vue-router"
import Chat from "../components/Chat.vue"
import Login from "../components/Login.vue"
import Private from "../components/Private.vue"


const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "login",
      component: Login
    },{
      path: "/chat/",
      name: "chat",
      component: Chat,
      beforeEnter: (to, from, next) => {
        if(from.name === "login" || from.name === "private"){
          next()
        } else {
          next({ name:"login" })
        }
      }
    },{
        //プライベートチャット遷移用
        path:"/private",
        name:"private",
        component:Private,
        beforeEnter:(to,from,next) => {
          if(from.name === "chat"){
            next()
          }else{
            next({name:"chat"})
          }
        }
      }
  ],
})

export default router