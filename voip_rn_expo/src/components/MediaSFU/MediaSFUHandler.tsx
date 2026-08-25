import React, { useRef, useEffect, useState } from "react";
import {
  CreateMediaSFURoomOptions,
  JoinMediaSFURoomOptions,
  MediasfuGeneric,
  PreJoinPage,
} from "mediasfu-reactnative-expo";
import { View } from "react-native";
import { roomLogger } from '../../utils/logger';
import {
  clientPlaceholderCredentials,
  createMediaSFURoom,
  joinMediaSFURoom,
} from '../../services/mediasfuRoomProxy';

export interface MediaSFUHandlerProps {
  action: "create" | "join";
  duration?: number;
  capacity?: number;
  name: string;
  meetingID?: string;
  sourceParameters: Record<string, any>;
  updateSourceParameters: (params: Record<string, any>) => void;
}

/**
 * MediaSFUHandler Component for React Native Expo
 *
 * This component handles MediaSFU room creation and joining using the official
 * mediasfu-reactnative-expo package. It operates headlessly (no UI) and integrates
 * with the MediaSFU SDK to provide real-time communication functionality.
 * 
 * Based on the working implementation from mediasfu_react_native_expo reference.
 */
const MediaSFUHandler: React.FC<MediaSFUHandlerProps> = ({
  action,
  duration,
  capacity,
  name,
  meetingID,
  sourceParameters,
  updateSourceParameters,
}) => {
  const noUIOptions = useRef<
    CreateMediaSFURoomOptions | JoinMediaSFURoomOptions | undefined
  >(undefined);

  // Stable reference to prevent re-renders
  const initializedRef = useRef(false);
  const lastPropsRef = useRef({ action, duration, capacity, name, meetingID });
  const [, setOptionsVersion] = useState(0);

  // Only initialize options once or when key props change
  useEffect(() => {
    const currentProps = { action, duration, capacity, name, meetingID };
    const propsChanged = JSON.stringify(currentProps) !== JSON.stringify(lastPropsRef.current);
    
    if (initializedRef.current && !propsChanged) {
      return; // Skip re-initialization if already initialized and props haven't changed
    }

    try {

      if (action === "create") {
        // Prepare parameters for creating a room
        noUIOptions.current = {
          action: "create",
          duration: duration || 5,
          capacity: capacity || 5,
          userName: name,
          eventType: "webinar",
          supportSIP: true,
          directionSIP: "both",
        };
      } else if (action === "join") {
        if (!meetingID) {
          throw new Error("Meeting ID is required for joining a room.");
        }

        // Prepare parameters for joining a room
        noUIOptions.current = {
          action: "join",
          userName: name,
          meetingID,
        };
      } else {
        throw new Error('Invalid action. Must be either "create" or "join".');
      }

      initializedRef.current = true;
      lastPropsRef.current = currentProps;
      setOptionsVersion((version) => version + 1);

    } catch (error) {
      roomLogger.error("Error handling MediaSFU action:", error);
    }
  }, [action, duration, capacity, name, meetingID]); // Only re-run when these key props change

  return (
    <View
      style={{
        width: 0,
        height: 0,
        maxHeight: 0,
        maxWidth: 0,
        overflow: "hidden",
      }}
    >
      {noUIOptions.current && (
        <MediasfuGeneric
          PrejoinPage={(options: any) => <PreJoinPage {...options} />}
          sourceParameters={sourceParameters}
          updateSourceParameters={updateSourceParameters}
          returnUI={false}
          noUIPreJoinOptions={noUIOptions.current}
          connectMediaSFU={true}
          credentials={clientPlaceholderCredentials}
          createMediaSFURoom={createMediaSFURoom}
          joinMediaSFURoom={joinMediaSFURoom}
          localLink=""
        />
      )}
    </View>
  );
};
export default MediaSFUHandler;
