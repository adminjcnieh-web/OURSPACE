# Skema Database (Cloud Firestore)

```
users/{uid}
  name, photo (data URL kecil), status, mood, online, lastSeen, typingAt, createdAt

rooms/main
  memberIds [uidA, uidB]   ← maksimal 2, ditegakkan rules
  inviteCode, inviteExpires, joinCode, anniversary "YYYY-MM-DD", createdAt

  messages/{id}
    from, type "text"|"media"|"voice", text, createdAt, editedAt, deleted
    media [{id, driveId, kind, thumb, name, mime}]
    voice {driveId, duration, peaks[40], mime}
    replyTo {id, from, preview}, forwarded, pinned
    reactions {uid: emoji}, favBy [uid], deliveredAt, readAt

  media/{id}          ← sumber Shared Gallery (semua foto & video)
    driveId, kind "image"|"video", thumb, name, mime, caption, from, messageId, createdAt

  stories/{id}        from, kind, text, driveId, mime, thumb, seen, createdAt, expiresAt
  notes/{id}          from, title, body, createdAt
  events/{id}         from, title, date, time, remindAt, createdAt
  music/{id}          from, title, url, createdAt
  memories/{id}       from, title, date, story, mediaId, createdAt
  games/ttt           board, turn, x
  games/rps           picks {uid: pilihan}, score {uid: n}
  calls/{id}          from, type, status, offer, answer, createdAt, answeredAt, endedAt
    callerCandidates/{id}, calleeCandidates/{id}
```

Status panggilan: `ringing`, `accepted`, `rejected`, `missed`, `ended`.

**Google Drive:** folder `OURSPACE`; pengunggah dicatat di `appProperties.uploader`. File tidak pernah dibuat publik.

**Apps Script Properties:** `FOLDER_ID`, `tokens_{uid}` (token push), `rem_{eventId}` (pengingat).

**Di perangkat:** cache media (Cache API, dihapus saat Keluar), tema dan wallpaper (localStorage), cache offline Firestore (IndexedDB).
