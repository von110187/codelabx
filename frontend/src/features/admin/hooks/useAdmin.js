import { useState, useCallback } from 'react';
import {
  getUsers,
  getReviews,
  getReviewDetails,
  updateUser    as apiUpdateUser,
  deleteUser    as apiDeleteUser,
  deleteReview  as apiDeleteReview,
  getAllTutorials,
  createTutorial  as apiCreateTutorial,
  updateTutorial  as apiUpdateTutorial,
  deleteTutorial  as apiDeleteTutorial,
} from '../api/adminApi';

/**
 * useAdmin — central state & actions for the admin dashboard.
 *
 * State shape:
 *   users         – User[]
 *   reviews       – Review[]
 *   reviewDetails – { [reviewId]: { review, suggestions } }
 *   loading       – { users, reviews, detail }
 *   errors        – { users, reviews, detail }
 *
 * Returned actions:
 *   fetchUsers()
 *   fetchReviews()
 *   fetchReviewDetails(reviewId)   ← caches; skips if already loaded
 *   updateUser(userId, data)
 *   deleteUser(userId)
 *   deleteReview(reviewId)
 */
export function useAdmin({ currentUserId, onCurrentUserUpdated } = {}) {
  const [users,         setUsers]         = useState([]);
  const [reviews,       setReviews]       = useState([]);
  const [reviewDetails, setReviewDetails] = useState({});
  const [tutorials,     setTutorials]     = useState([]);

  const [loading, setLoading] = useState({
    users:     false,
    reviews:   false,
    detail:    false,
    tutorials: false,
  });

  const [errors, setErrors] = useState({
    users:     null,
    reviews:   null,
    detail:    null,
    tutorials: null,
  });

  // ── Fetch helpers ──────────────────────────────────────────────────────

  const setLoad  = (key, val) => setLoading(prev => ({ ...prev, [key]: val }));
  const setError = (key, msg) => setErrors(prev  => ({ ...prev, [key]: msg }));

  // ── Users ──────────────────────────────────────────────────────────────

  const fetchUsers = useCallback(async () => {
    setLoad('users', true);
    setError('users', null);
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      setError('users', err.message);
    } finally {
      setLoad('users', false);
    }
  }, []);

  const updateUser = useCallback(async (userId, data) => {
    try {
      const updated = await apiUpdateUser(userId, data);
      setUsers(prev =>
        prev.map(u => (u.id === userId ? { ...u, ...updated } : u))
      );
      // Sync global context if the admin edited their own account
      if (userId === currentUserId && onCurrentUserUpdated) {
        onCurrentUserUpdated(prev => ({ ...prev, ...updated }));
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [currentUserId, onCurrentUserUpdated]);

  const deleteUser = useCallback(async (userId) => {
    try {
      await apiDeleteUser(userId);
      setUsers(prev => prev.filter(u => u.id !== userId));
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, []);

  // ── Reviews ────────────────────────────────────────────────────────────

  const fetchReviews = useCallback(async () => {
    setLoad('reviews', true);
    setError('reviews', null);
    try {
      const data = await getReviews();
      setReviews(data);
    } catch (err) {
      setError('reviews', err.message);
    } finally {
      setLoad('reviews', false);
    }
  }, []);

  /**
   * Fetches full review detail (including suggestions) for a single review.
   * Result is cached in reviewDetails[reviewId]; re-expand reuses the cache.
   */
  const fetchReviewDetails = useCallback(async (reviewId) => {
    // Return cached data immediately — no extra network call
    if (reviewDetails[reviewId]) return;

    setLoad('detail', true);
    setError('detail', null);
    try {
      const data = await getReviewDetails(reviewId);
      setReviewDetails(prev => ({ ...prev, [reviewId]: data }));
    } catch (err) {
      setError('detail', err.message);
    } finally {
      setLoad('detail', false);
    }
  }, [reviewDetails]);

  const deleteReview = useCallback(async (reviewId) => {
    try {
      await apiDeleteReview(reviewId);
      setReviews(prev => prev.filter(r => r.id !== reviewId));
      // Evict the detail cache entry too
      setReviewDetails(prev => {
        const next = { ...prev };
        delete next[reviewId];
        return next;
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, []);

  // ── Tutorials ──────────────────────────────────────────────────────────

  const fetchTutorials = useCallback(async () => {
    setLoad('tutorials', true);
    setError('tutorials', null);
    try {
      const data = await getAllTutorials();
      setTutorials(data);
    } catch (err) {
      setError('tutorials', err.message);
    } finally {
      setLoad('tutorials', false);
    }
  }, []);

  const createTutorial = useCallback(async (data) => {
    try {
      const created = await apiCreateTutorial(data);
      setTutorials(prev => prev.some(t => t.id === created.id) ? prev : [...prev, created]);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, []);

  const updateTutorial = useCallback(async (id, data) => {
    try {
      const updated = await apiUpdateTutorial(id, data);
      setTutorials(prev => prev.map(t => t.id === id ? updated : t));
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, []);

  const deleteTutorial = useCallback(async (id) => {
    try {
      await apiDeleteTutorial(id);
      setTutorials(prev => prev.filter(t => t.id !== id));
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, []);

  // ── Public API ─────────────────────────────────────────────────────────

  return {
    // State
    users,
    reviews,
    reviewDetails,
    tutorials,
    loading,
    errors,

    // Actions
    actions: {
      fetchUsers,
      fetchReviews,
      fetchReviewDetails,
      updateUser,
      deleteUser,
      deleteReview,
      fetchTutorials,
      createTutorial,
      updateTutorial,
      deleteTutorial,
    },
  };
}