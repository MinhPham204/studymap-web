import { useEffect, useRef, useState, useCallback } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { WebRTCService } from "../../../service/webrtc.service";
import { useAppSelector } from "../../../store/hooks";

export type MessageChatRTC = {
  from: string;
  time: number;
  content: string;
};

export function useWebRTC(roomId?: string, provider?: HocuspocusProvider | null) {
  const hasJoined = useRef(false);
  const peers = useRef(
    new Map<string, { pc: RTCPeerConnection; dc?: RTCDataChannel }>(),
  );
  const localStream = useRef<MediaStream | null>(null);
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(
    new Map(),
  );
  const [message, setMessage] = useState<MessageChatRTC[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  const profile = useAppSelector((state) => state.auth.user.profile);
  const username = profile
    ? `${profile.firstName} ${profile.lastName}`.trim()
    : "Anonymous";

  const updateRemoteStreams = useCallback(
    (updater: (prev: Map<string, MediaStream>) => Map<string, MediaStream>) => {
      setRemoteStreams((prev) => {
        const newMap = updater(prev);
        remoteStreamsRef.current = newMap;
        return newMap;
      });
    },
    [],
  );

  const appendMessage = useCallback(
    (
      { user, time, text }: { user: string; time: number; text: string },
      isSelf: boolean,
    ) => {
      const prefix = isSelf ? "You" : user;
      setMessage((prev) => [
        ...prev,
        { from: prefix, time: time, content: text },
      ]);
    },
    [],
  );

  const onReceiveMessageCallback = useCallback(
    (e: MessageEvent) => {
      const payload = JSON.parse(e.data);
      appendMessage(payload, false);
    },
    [appendMessage],
  );

  const sendData = useCallback(
    (messageText: string) => {
      if (!messageText) return;
      const payload = { user: username, time: Date.now(), text: messageText };
      peers.current.forEach(({ dc }, peerId) => {
        if (dc?.readyState === "open") {
          console.log("Sending message via DC to", peerId, payload);
          dc.send(JSON.stringify(payload));
        }
      });
      appendMessage(payload, true);
    },
    [username, appendMessage],
  );

  const initMedia = useCallback(async (localAudio: HTMLAudioElement) => {
    try {
      localStream.current = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: true,
      });
      localAudio.srcObject = localStream.current;
      localAudio.play();
      peers.current.forEach(({ pc }) => {
        if (localStream.current) {
          localStream.current.getTracks().forEach((track) => {
            pc.addTrack(track, localStream.current!);
          });
        }
      });
      return true;
    } catch (err) {
      console.error("Error accessing media devices:", err);
      return false;
    }
  }, []);

  const turnOffAudio = useCallback(() => {
    if (!localStream.current) return;
    localStream.current.getAudioTracks().forEach((t) => { t.enabled = false; });
  }, []);

  const turnOnAudio = useCallback(() => {
    try {
      localStream.current?.getAudioTracks().forEach((t) => { t.enabled = true; });
    } catch (err) {
      console.log("Error accessing media devices:", err);
    }
  }, []);

  const sendSignal = useCallback(
    (type: string, payload: object) => {
      provider?.sendStateless(JSON.stringify({ type, ...payload }));
    },
    [provider],
  );

  useEffect(() => {
    if (!provider || hasJoined.current) return;
    hasJoined.current = true;

    if (roomId) {
      provider.sendStateless(JSON.stringify({ type: "join", name: username }));
      setIsConnected(true);
    }

    const handleStateless = ({ payload }: { payload: string }) => {
      const msg = JSON.parse(payload);

      if (msg.type === "connected") {
        console.log("My connection ID:", msg.id);
      } else if (msg.type === "room_users") {
        console.log("Current room users:", msg.users);
        for (const user of msg.users) {
          const remoteId = user.id;
          if (peers.current.has(remoteId)) continue;

          let pc: RTCPeerConnection;
          if (localStream.current !== null) {
            pc = WebRTCService.createPeerConnection(remoteId, localStream.current, sendSignal);
          } else {
            pc = WebRTCService.createPConfig();
          }

          pc.ontrack = (e) => {
            const stream = e.streams[0];
            updateRemoteStreams((prev) => {
              const map = new Map(prev);
              map.set(remoteId, stream);
              return map;
            });
          };

          const dc = pc.createDataChannel("chat");
          dc.onopen = () => console.log("DC open to", remoteId);
          dc.onmessage = onReceiveMessageCallback;

          const existing = peers.current.get(remoteId);
          if (existing) {
            existing.dc = dc;
          } else {
            peers.current.set(remoteId, { pc, dc });
          }

          WebRTCService.createOffer(remoteId, pc, sendSignal);
        }
      } else if (msg.type === "getOffer") {
        console.log("Received offer from:", msg.from);
        let pc: RTCPeerConnection;
        const existingPeer = peers.current.get(msg.from);

        if (existingPeer) {
          pc = existingPeer.pc;
        } else if (localStream.current !== null) {
          pc = WebRTCService.createPeerConnection(msg.from, localStream.current, sendSignal);
          peers.current.set(msg.from, { pc });

          pc.ontrack = (e) => {
            const stream = e.streams[0];
            updateRemoteStreams((prev) => {
              const map = new Map(prev);
              map.set(msg.from, stream);
              return map;
            });
          };

          pc.ondatachannel = (event) => {
            const dc = event.channel;
            dc.onmessage = onReceiveMessageCallback;
            dc.onopen = () => console.log("DC open from", msg.from);
            const peer = peers.current.get(msg.from);
            if (peer && !peer.dc) peer.dc = dc;
          };
        } else {
          pc = WebRTCService.createPConfig();
          pc.ondatachannel = (event) => {
            const dc = event.channel;
            dc.onmessage = onReceiveMessageCallback;
            dc.onopen = () => console.log("DC open from", msg.from);
            const peer = peers.current.get(msg.from);
            if (peer && !peer.dc) peer.dc = dc;
          };
        }

        WebRTCService.createAnswer(pc, msg.from, msg.sdp, sendSignal);
      } else if (msg.type === "getAnswer") {
        console.log("Received answer from:", msg.from);
        const peer = peers.current.get(msg.from);
        if (!peer) return;
        const currentRd = peer.pc.remoteDescription;
        if (!currentRd || currentRd.type !== "answer") {
          peer.pc.setRemoteDescription({ type: "answer", sdp: msg.sdp.sdp });
        }
      } else if (msg.type === "getCandidate") {
        if (!msg.candidate) return;
        const peer = peers.current.get(msg.from);
        if (!peer) return;
        peer.pc.addIceCandidate({
          candidate: msg.candidate.candidate,
          sdpMid: msg.candidate.sdpMid,
          sdpMLineIndex: msg.candidate.sdpMLineIndex,
        });
      } else if (msg.type === "user_exit") {
        const peer = peers.current.get(msg.id);
        if (!peer) return;
        peer.pc.close();
        peer.dc?.close();
        peers.current.delete(msg.id);
        if (remoteStreamsRef.current.has(msg.id)) {
          updateRemoteStreams((prev) => {
            const map = new Map(prev);
            map.delete(msg.id);
            return map;
          });
        }
        console.log("User left:", msg.id);
      }
    };

    provider.on("stateless", handleStateless);

    const currentPeers = peers.current;
    return () => {
      provider.sendStateless(JSON.stringify({ type: "user_exit" }));
      provider.off("stateless", handleStateless);
      localStream.current?.getTracks().forEach((t) => t.stop());
      WebRTCService.cleanupAllPeers(currentPeers);
    };
  }, [roomId, provider, username, sendSignal, onReceiveMessageCallback, updateRemoteStreams]);

  return {
    peers,
    initMedia,
    message,
    sendData,
    remoteStreams,
    turnOffAudio,
    turnOnAudio,
    isConnected,
  };
}
