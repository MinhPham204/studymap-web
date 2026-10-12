type SignalSender = (type: string, payload: object) => void;

const pcConfig = {
  iceServers: [
    {
      urls: import.meta.env.VITE_MEMAP_TURN_SERVER_URL,
      username: import.meta.env.VITE_MEMAP_TURN_SERVER_USERNAME,
      credential: import.meta.env.VITE_MEMAP_TURN_SERVER_CREDENTIAL,
    },
  ],
};

export const WebRTCService = {
  createPConfig: () => {
    const pc = new RTCPeerConnection({
      ...pcConfig,
      iceTransportPolicy: "all",
    });
    return pc;
  },

  createPeerConnection: (remoteId: string, localStream: MediaStream, sendSignal: SignalSender) => {
    const pc = WebRTCService.createPConfig();

    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });

    pc.onicecandidate = (e) => {
      if (!e.candidate) return;
      sendSignal("candidate", {
        to: remoteId,
        candidate: {
          candidate: e.candidate.candidate,
          sdpMid: e.candidate.sdpMid,
          sdpMLineIndex: e.candidate.sdpMLineIndex,
        },
      });
    };

    pc.oniceconnectionstatechange = () => {
      console.log("ICE state:", pc.iceConnectionState);
    };
    return pc;
  },

  async createOffer(remoteId: string, pc: RTCPeerConnection, sendSignal: SignalSender) {
    console.log("Create offer");
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSignal("offer", { to: remoteId, sdp: { type: offer.type, sdp: offer.sdp } });
  },

  async createAnswer(
    pc: RTCPeerConnection,
    from: string,
    sdp: RTCSessionDescriptionInit,
    sendSignal: SignalSender,
  ) {
    console.log("Create answer");
    if (!pc.remoteDescription || pc.remoteDescription.type === "offer") {
      await pc.setRemoteDescription({ type: "offer", sdp: sdp.sdp });
    }
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    sendSignal("answer", { to: from, sdp: { type: answer.type, sdp: answer.sdp } });
  },

  cleanupAllPeers(
    peers: Map<string, { pc: RTCPeerConnection; dc?: RTCDataChannel }>,
  ) {
    peers.forEach(({ pc, dc }) => {
      dc?.close();
      pc.close();
    });
    peers.clear();
  },
};
