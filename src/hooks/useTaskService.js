import { useAuth } from '../context/AuthContext';
import * as firebaseService from '../services/taskService';
import * as localService from '../services/localTaskService';

const useTaskService = () => {
  const { user } = useAuth();
  return user?.isGuest ? localService : firebaseService;
};

export default useTaskService;
