<script setup>
import { onMounted, ref, reactive, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Excalidraw } from '@excalidraw/excalidraw'
import { io } from 'socket.io-client'
import '@excalidraw/excalidraw/index.css'
import Avatar from '@/volt/Avatar.vue'
import { faker } from '@faker-js/faker'

const excalidrawRef = ref(null)
const excalidrawAPI = ref(null)
let root = null

const route = useRoute()
const drawingId = route.params.id

// Generate a unique user for demo; replace with real user info in production
const myUserId = Math.random().toString(36)
const myName = `${faker.hacker.adjective()} ${faker.hacker.noun()}`
const myColor = '#4f46e5'

// Drawing and collaborators state
const drawingState = reactive({
  elements: [],
  appState: {},
  files: null,
  collaborators: new Map()
})

// Track if the local user is actively editing
const isEditing = ref(false)
// Buffer for remote updates received while editing
let bufferedRemoteUpdate = null

let socket
function connectSocket() {
  socket = io('http://localhost:3000')

  socket.on('connect', () => {
    // Join the drawing room
    socket.emit('join-drawing', {
      drawingId,
      user: { userId: myUserId, username: myName, color: myColor }
    })
  })

  socket.on('init', (msg) => {
    Object.assign(drawingState, msg.drawingState)
    drawingState.collaborators = new Map(Object.entries(msg.collaborators || {}))
    if (excalidrawAPI.value) {
      excalidrawAPI.value.updateScene({
        elements: drawingState.elements,
        appState: { collaborators: drawingState.collaborators },
        files: drawingState.files
      })
    }
  })

  socket.on('pointer-update', (msg) => {
    drawingState.collaborators.set(msg.userId, msg.collaborator)
    if (excalidrawAPI.value) {
      excalidrawAPI.value.updateScene({
        
        elements: drawingState.elements,
        appState: { collaborators: drawingState.collaborators },
        files: drawingState.files
      })
    }
  })

  socket.on('collaborator-left', (msg) => {
    drawingState.collaborators.delete(msg.userId)
    if (excalidrawAPI.value) {
      excalidrawAPI.value.updateScene({
        elements: drawingState.elements,
        appState: { collaborators: drawingState.collaborators },
        files: drawingState.files
      })
    }
  })

  socket.on('drawing-update', (msg) => {
    // Only apply remote updates if not editing
    if (!isEditing.value && excalidrawAPI.value) {
      Object.assign(drawingState, msg.drawingState)
      excalidrawAPI.value.updateScene({
        elements: drawingState.elements,
        appState: { collaborators: drawingState.collaborators },
        files: drawingState.files
      })
    } else {
      // Buffer the update to apply after editing
      bufferedRemoteUpdate = msg.drawingState
    }
  })
}

onMounted(() => {
  connectSocket()
  if (excalidrawRef.value) {
    root = createRoot(excalidrawRef.value)

    root.render(createElement(Excalidraw, {
      theme: 'dark',
      excalidrawAPI: api => excalidrawAPI.value = api,
      onChange: (elements, appState, files) => {
        socket?.emit('drawing-update', { drawingId, elements, appState, files })
      },
      onPointerUpdate: (payload) => {
        socket?.emit('pointer-update', {
          drawingId,
          userId: myUserId,
          username: myName,
          color: myColor,
          pointer: payload.pointer,
          selectedElementIds: payload.selectedElementIds
        })
      },
      // Track editing state
      onPointerDown: () => { isEditing.value = true },
      onPointerUp: () => {
        isEditing.value = false
        // If there was a buffered remote update, apply it now
        if (bufferedRemoteUpdate && excalidrawAPI.value) {
          Object.assign(drawingState, bufferedRemoteUpdate)
          excalidrawAPI.value.updateScene({
            elements: drawingState.elements,
            appState: { collaborators: drawingState.collaborators },
            files: drawingState.files
          })
          bufferedRemoteUpdate = null
        }
      }
    }))
  }
})

onBeforeUnmount(() => {
  if (root) root.unmount()
  if (socket) socket.disconnect()
})
</script>

<template>
  <div ref="excalidrawRef" class="flex-1" />
</template>