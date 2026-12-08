import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type AuthStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  ResetPassword: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Search: undefined;
  Requests: undefined;
  Connections: undefined;
  Dashboard: undefined;
};

export type MainStackParamList = {
  Tabs: undefined;
  MatchDetail: { userId: string };
  ConnectionDetail: { connectionId: string };
  EditProfile: undefined;
  ManageSkills: undefined;
  Notifications: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  Auth: undefined;
  Onboarding: undefined;
  Main: undefined;
};

/** Tab screens can also navigate to stack screens (e.g. MatchDetail). */
export type MainTabScreenProps<T extends keyof MainTabParamList> =
  CompositeScreenProps<
    BottomTabScreenProps<MainTabParamList, T>,
    NativeStackScreenProps<MainStackParamList>
  >;
