import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/app/HomeScreen';
import AddTaskScreen from '../screens/app/AddTaskScreen';
import TaskDetailScreen from '../screens/app/TaskDetailScreen';
import SecurityScreen from '../screens/app/SecurityScreen';
import { COLORS } from '../utils/constants';

const Stack = createNativeStackNavigator();

const AppNavigator = () => (
  <Stack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: COLORS.white },
      headerTitleStyle: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 18 },
      headerTintColor: COLORS.primary,
      headerShadowVisible: false,
      contentStyle: { backgroundColor: COLORS.background },
    }}
  >
    <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
    <Stack.Screen name="AddTask" component={AddTaskScreen} options={{ title: 'New Task', presentation: 'modal' }} />
    <Stack.Screen name="TaskDetail" component={TaskDetailScreen} options={{ title: 'Task Details' }} />
    <Stack.Screen name="Security" component={SecurityScreen} options={{ title: 'Encryption & Security' }} />
  </Stack.Navigator>
);

export default AppNavigator;
