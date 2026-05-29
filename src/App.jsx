import { useState, useEffect } from 'react'
import './App.css'

// 請替換成您部署後的 GAS URL
const GAS_URL = 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec';

function App() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(false)
  const [viewMode, setViewMode] = useState('calendar')
  const [viewDate, setViewDate] = useState(new Date())
  const [newEvent, setNewEvent] = useState({
    summary: '',
    start: '',
    end: '',
    category: '工作',
    description: ''
  })

  // 從 Google Sheets 獲取資料
  const fetchEvents = async () => {
    setLoading(true)
    try {
      const res = await fetch(GAS_URL)
      const data = await res.json()
      setEvents(data)
    } catch (err) {
      console.error("讀取失敗:", err)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchEvents()
  }, [])

  // 新增事項到 Google Sheets
  const handleAddEvent = async (e) => {
    e.preventDefault()
    const eventData = { ...newEvent, id: Date.now(), action: 'add' }
    
    await fetch(GAS_URL, {
      method: 'POST',
      mode: 'no-cors', // GAS 需要處理 CORS
      body: JSON.stringify(eventData)
    })
    
    setEvents([...events, eventData])
    setNewEvent({ summary: '', start: '', end: '', category: '工作', description: '' })
    setTimeout(fetchEvents, 2000) // 延遲刷新以確保 GAS 已寫入
  }

  // 匯出為 .ics 檔案
  const exportToICS = () => {
    let icsContent = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Calendar WebApp//TW\n";
    
    events.forEach(ev => {
      const start = new Date(ev.start).toISOString().replace(/[-:]/g, '').split('.')[0] + "Z";
      const end = new Date(ev.end).toISOString().replace(/[-:]/g, '').split('.')[0] + "Z";
      icsContent += "BEGIN:VEVENT\n";
      icsContent += `SUMMARY:${ev.summary}\n`;
      icsContent += `DTSTART:${start}\n`;
      icsContent += `DTEND:${end}\n`;
      icsContent += `CATEGORIES:${ev.category}\n`;
      icsContent += `DESCRIPTION:${ev.description || ''}\n`;
      icsContent += "END:VEVENT\n";
    });
    
    icsContent += "END:VCALENDAR";

    const blob = new Blob([icsContent], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `calendar-events-${new Date().toISOString().slice(0,10)}.ics`;
    link.click();
  }

  // 匯入 .ics 檔案
  const importICS = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target.result;
      const vevents = text.split("BEGIN:VEVENT").slice(1);
      const importedEvents = vevents.map(vevent => {
        return {
          id: Date.now() + Math.random(),
          summary: vevent.match(/SUMMARY:(.*)/)?.[1] || "未命名事項",
          start: vevent.match(/DTSTART:(.*)/)?.[1] || "",
          end: vevent.match(/DTEND:(.*)/)?.[1] || "",
          category: vevent.match(/CATEGORIES:(.*)/)?.[1] || "匯入",
          description: vevent.match(/DESCRIPTION:(.*)/)?.[1] || ""
        };
      });

      // 同步到 GAS
      await fetch(GAS_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ action: 'import', events: importedEvents })
      });
      fetchEvents();
    };
    reader.readAsText(file);
  }

  // 日曆視圖相關邏輯
  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
  const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay();
  const monthName = viewDate.toLocaleString('zh-TW', { month: 'long', year: 'numeric' });

  const calendarDays = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(d);

  const isSameDay = (dateStr, dayNum) => {
    if (!dateStr || !dayNum) return false;
    const date = new Date(dateStr);
    return date.getFullYear() === viewDate.getFullYear() &&
           date.getMonth() === viewDate.getMonth() &&
           date.getDate() === dayNum;
  };

  return (
    <div className="dashboard">
      <header className="glass-header">
        <div className="header-content">
          <div className="logo-section">
            <span className="icon">📅</span>
            <h1>2026 行事曆<span>助手</span></h1>
          </div>
          <div className="view-toggle">
            <button className={`btn-toggle ${viewMode === 'calendar' ? 'active' : ''}`} onClick={() => setViewMode('calendar')}>日曆視圖</button>
            <button className={`btn-toggle ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}>清單視圖</button>
          </div>
          <div className="global-actions">
            <button className="btn outline" onClick={exportToICS}>📤 匯出檔案</button>
            <input type="file" accept=".ics" onChange={importICS} id="import-ics" hidden />
            <label htmlFor="import-ics" className="btn outline label-btn">📥 匯入檔案</label>
            <button className="btn refresh-btn" onClick={fetchEvents} disabled={loading}>
              {loading ? '🔄 同步中' : '🔃 重新整理'}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <section className="card add-event-card">
          <form onSubmit={handleAddEvent} className="horizontal-form">
            <div className="input-group full-width">
              <label>活動名稱</label>
              <input 
                type="text" placeholder="輸入活動名稱..." required
                value={newEvent.summary} onChange={e => setNewEvent({...newEvent, summary: e.target.value})}
              />
            </div>
            <div className="input-row">
              <div className="input-group">
                <label>📅 開始時間</label>
                <input type="datetime-local" required value={newEvent.start} onChange={e => setNewEvent({...newEvent, start: e.target.value})} />
              </div>
              <div className="input-group">
                <label>📅 結束時間</label>
                <input type="datetime-local" required value={newEvent.end} onChange={e => setNewEvent({...newEvent, end: e.target.value})} />
              </div>
              <div className="input-group">
                <label>🏷️ 分類</label>
                <select value={newEvent.category} onChange={e => setNewEvent({...newEvent, category: e.target.value})}>
                  <option value="工作">💼 工作</option>
                  <option value="個人">🏠 個人</option>
                  <option value="重要">🔥 重要</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn primary submit-btn">✨ 儲存新行程</button>
          </form>
        </section>

        {viewMode === 'list' ? (
          <section className="card list-card">
            <div className="card-header">
              <h2>📋 事項清單</h2>
              <span className="event-count">{events.length} 個項目</span>
            </div>
            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th width="40%">活動內容</th>
                    <th>開始</th>
                    <th>結束</th>
                    <th>分類</th>
                  </tr>
                </thead>
                <tbody>
                  {events.length > 0 ? events.map((ev, index) => (
                  <tr key={index}>
                    <td className="summary-cell">
                      <div className="summary-text">{ev.summary}</div>
                      <div className="mobile-only">{ev.category}</div>
                    </td>
                    <td>{new Date(ev.start).toLocaleString('zh-TW', { hour12: false })}</td>
                    <td>{new Date(ev.end).toLocaleString('zh-TW', { hour12: false })}</td>
                    <td><span className={`tag ${ev.category}`}>{ev.category}</span></td>
                  </tr>
                  )) : (
                    <tr><td colSpan="4" className="empty-state">目前沒有任何行程</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="card calendar-card">
            <div className="card-header">
              <div className="calendar-nav">
                <button className="nav-btn" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1))}>◀</button>
                <h2>{monthName}</h2>
                <button className="nav-btn" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1))}>▶</button>
              </div>
              <span className="event-count">{events.length} 個行程</span>
            </div>
            <div className="calendar-grid">
              {['日', '一', '二', '三', '四', '五', '六'].map(d => <div key={d} className="weekday">{d}</div>)}
              {calendarDays.map((day, i) => {
                const isToday = day && new Date().getDate() === day && new Date().getMonth() === viewDate.getMonth() && new Date().getFullYear() === viewDate.getFullYear();
                return (
                  <div key={i} className={`day-cell ${day ? '' : 'empty'} ${isToday ? 'today' : ''}`}>
                    {day && (
                      <>
                        <span className="day-num">{day}</span>
                        <div className="day-events">
                          {events.filter(ev => isSameDay(ev.start, day)).map((ev, idx) => (
                            <div key={idx} className={`event-dot ${ev.category}`} title={ev.summary}></div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
