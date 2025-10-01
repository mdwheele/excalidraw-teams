import express from 'express'
import http from 'node:http'
import { Server } from 'socket.io'
import cors from 'cors'
import { join } from 'node:path'

import knexfile from './knexfile.js'
import createKnex from 'knex'

const knex = createKnex(knexfile.production)

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
  cors: { origin: '*' }
})

// In-memory state for each drawing
const drawings = {}

// Helper to load drawing from database if not in memory
async function loadDrawing(id) {
  if (!drawings[id]) {
    const [drawing] = await knex('drawings').where('id', id)

    if (drawing) {
      drawings[id] = { 
        ...JSON.parse(drawing.data), 
        collaborators: {}, 
        lastSaved: Date.now() 
      }
    } else {
      drawings[id] = { elements: [], appState: {}, files: null, collaborators: {}, lastSaved: Date.now() }
    }
  }
  
  return drawings[id]
}

io.on('connection', (socket) => {
  let currentDrawingId = null
  let userId = null

  socket.on('join-drawing', async ({ drawingId, user }) => {
    currentDrawingId = drawingId
    userId = user.userId

    await loadDrawing(drawingId)
    socket.join(drawingId)
    
    socket.emit('init', { drawingState: drawings[drawingId], collaborators: drawings[drawingId].collaborators })
  })

  socket.on('pointer-update', ({ drawingId, userId, ...collaborator }) => {
    if (!drawings[drawingId]) {
      return
    }
    
    drawings[drawingId].collaborators[userId] = collaborator
    
    socket.to(drawingId).emit('pointer-update', { userId, collaborator })
  })

  socket.on('drawing-update', ({ drawingId, elements, appState, files }) => {
    if (!drawings[drawingId]) {
      return
    }

    drawings[drawingId].elements = elements
    drawings[drawingId].appState = appState
    drawings[drawingId].files = files
    
    socket.to(drawingId).emit('drawing-update', { drawingState: { elements, appState, files } })
  })

  socket.on('disconnect', () => {
    if (currentDrawingId && userId && drawings[currentDrawingId]) {
      delete drawings[currentDrawingId].collaborators[userId]

      socket.to(currentDrawingId).emit('collaborator-left', { userId })
    }
  })
})

setInterval(async () => {
  for (const [drawingId, state] of Object.entries(drawings)) {
    if (!state.lastSaved || Date.now() - state.lastSaved > 9000) {
      await knex('drawings')
        .insert({
          id: drawingId,
          data: JSON.stringify({
            elements: state.elements,
            appState: state.appState,
            files: state.files
          })
        })
        .onConflict('id')
        .merge()

      state.lastSaved = Date.now()
    }
  }
}, 10000)

app.use(express.static(join(process.cwd(), 'dist')))

server.listen(3000)