import { useState } from 'react';
import { X, Usb, Wifi, AlertCircle, Radio } from 'lucide-react';
import { esp32Service } from '../services/esp32Connection';
import type { ESP32ConnectionStatus } from '../services/esp32Connection';

interface ConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: ESP32ConnectionStatus;
  onConnectedToLive: () => void;
}

export const ConnectionModal: React.FC<ConnectionModalProps> = ({
  isOpen,
  onClose,
  status,
  onConnectedToLive,
}) => {
  const [activeTab, setActiveTab] = useState<'serial' | 'wifi'>('serial');
  const [wifiIp, setWifiIp] = useState('http://192.168.4.1/api/data');
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleConnectSerial = async () => {
    setIsConnecting(true);
    setErrorMsg(null);
    try {
      const ok = await esp32Service.connectSerial();
      if (ok) {
        onConnectedToLive();
        onClose();
      } else {
        setErrorMsg('Could not open serial port. Ensure USB cable is connected and serial monitor is closed in Arduino IDE.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Serial connection error');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleConnectWifi = () => {
    setErrorMsg(null);
    if (wifiIp.startsWith('ws://') || wifiIp.startsWith('wss://')) {
      esp32Service.connectWebSocket(wifiIp);
    } else {
      esp32Service.connectHttpPoll(wifiIp, 1500);
    }
    onConnectedToLive();
    onClose();
  };

  const handleDisconnect = () => {
    esp32Service.disconnect();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content connect-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Radio className="text-cyan" size={20} />
            <div>
              <h2 className="modal-title">CONNECT ESP32 HARDWARE</h2>
              <p className="modal-subtitle">Direct Hardware Ingestion for LIVE MODE Monitoring</p>
            </div>
          </div>
          <button className="btn-close-modal" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Current Status Indicator */}
          <div className={`connection-status-banner ${status.connected ? 'connected' : 'disconnected'}`}>
            <div className="banner-left">
              <span className={`status-circle ${status.connected ? 'circle-green' : 'circle-red'}`}></span>
              <div>
                <strong>{status.connected ? 'ESP32 CONNECTED' : 'ESP32 NOT CONNECTED'}</strong>
                <p className="subtext">{status.portInfo || 'No active hardware stream'}</p>
              </div>
            </div>
            {status.connected && (
              <button className="btn-disconnect" onClick={handleDisconnect}>
                Disconnect
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="alert-box alert-danger">
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Connection Mode Tabs */}
          <div className="tabs-header">
            <button 
              className={`tab-btn ${activeTab === 'serial' ? 'active' : ''}`}
              onClick={() => setActiveTab('serial')}
            >
              <Usb size={16} />
              <span>USB Web Serial (Recommended)</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'wifi' ? 'active' : ''}`}
              onClick={() => setActiveTab('wifi')}
            >
              <Wifi size={16} />
              <span>Wi-Fi / Local Network</span>
            </button>
          </div>

          {activeTab === 'serial' ? (
            <div className="tab-content">
              <div className="info-card">
                <h4>Direct Browser-to-ESP32 USB Communication</h4>
                <p>
                  Connect your ESP32 via USB and click Connect below. The dashboard uses the standard Web Serial API 
                  at <strong>115200 Baud</strong>.
                </p>
                <ul>
                  <li><strong>Plug &amp; Play:</strong> Works directly with the existing <code>EdgeTwin_SelfHealing_VirtualSensor.ino</code> sketch!</li>
                  <li><strong>Zero Installation:</strong> No Python bridge or local server needed.</li>
                  <li><strong>Dual Parser:</strong> Automatically recognizes both structured JSON and Arduino Serial Monitor text logs.</li>
                </ul>
              </div>

              <div className="action-row">
                <button 
                  className="btn-primary-connect"
                  onClick={handleConnectSerial}
                  disabled={isConnecting}
                >
                  <Usb size={16} />
                  <span>{isConnecting ? 'Selecting Port...' : 'Select USB COM Port'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="tab-content">
              <div className="info-card">
                <h4>Local HTTP / WebSocket IP Stream</h4>
                <p>
                  If using the optional Wi-Fi sketch (e.g. <code>EdgeTwin_SelfHealing_WiFi_JSON.ino</code>), 
                  enter your ESP32's local IP address.
                </p>
              </div>

              <div className="ip-input-group">
                <label>ESP32 Local URL or IP Address:</label>
                <div className="input-row">
                  <input 
                    type="text"
                    value={wifiIp}
                    onChange={e => setWifiIp(e.target.value)}
                    placeholder="http://192.168.4.1/api/data or ws://..."
                  />
                  <button className="btn-primary-connect" onClick={handleConnectWifi}>
                    Connect
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
