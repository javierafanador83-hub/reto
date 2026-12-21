import { supabase, isSupabaseConfigured } from './supabaseClient.js';

const TOKEN_STORAGE_KEY = 'duelo2027_session_token';

function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function callRpc(fnName, params = {}) {
  const { data, error } = await supabase.rpc(fnName, params);
  if (error) {
    throw new Error(error.message || 'Ocurrió un error al comunicar con Supabase.');
  }
  return data;
}

async function requestLocal(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new Error(data?.error || 'Ocurrió un error en el servidor.');
  }
  return data;
}

export const backendMode = isSupabaseConfigured ? 'supabase' : 'local';

export const api = {
  async me() {
    if (isSupabaseConfigured) {
      const token = getStoredToken();
      if (!token) return { user: null, duel: null };
      const data = await callRpc('rpc_auth_me', { p_token: token });
      if (!data?.user) setStoredToken('');
      return data;
    }
    return requestLocal('/api/auth/me');
  },

  async register({ username, displayName, password, baseSalaryMonthly }) {
    if (isSupabaseConfigured) {
      const data = await callRpc('rpc_auth_register', {
        p_username: username,
        p_display_name: displayName,
        p_password: password,
        p_base_salary_monthly: Number(baseSalaryMonthly || 0),
      });
      if (data?.token) setStoredToken(data.token);
      return { user: data.user, duel: data.duel };
    }
    return requestLocal('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, displayName, password, baseSalaryMonthly }),
    });
  },

  async login({ username, password }) {
    if (isSupabaseConfigured) {
      const data = await callRpc('rpc_auth_login', {
        p_username: username,
        p_password: password,
      });
      if (data?.token) setStoredToken(data.token);
      return { user: data.user, duel: data.duel };
    }
    return requestLocal('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  async logout() {
    if (isSupabaseConfigured) {
      const token = getStoredToken();
      if (token) {
        try {
          await callRpc('rpc_auth_logout', { p_token: token });
        } catch {
          // clear local session regardless
        }
      }
      setStoredToken('');
      return { ok: true };
    }
    return requestLocal('/api/auth/logout', { method: 'POST' });
  },

  async updateProfile({ displayName, baseSalaryMonthly, dailyMantra }) {
    if (isSupabaseConfigured) {
      return callRpc('rpc_user_update_profile', {
        p_token: getStoredToken(),
        p_display_name: displayName,
        p_base_salary_monthly: Number(baseSalaryMonthly || 0),
        p_daily_mantra: dailyMantra,
      });
    }
    return requestLocal('/api/user/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName, baseSalaryMonthly, dailyMantra }),
    });
  },

  async createDuel({ title, currency, yearlyGoal, stake }) {
    if (isSupabaseConfigured) {
      return callRpc('rpc_duel_create', {
        p_token: getStoredToken(),
        p_title: title,
        p_currency: currency,
        p_yearly_goal: Number(yearlyGoal || 20800),
        p_stake: stake || '',
      });
    }
    return requestLocal('/api/duels', {
      method: 'POST',
      body: JSON.stringify({ title, currency, yearlyGoal, stake }),
    });
  },

  async joinDuel(code) {
    if (isSupabaseConfigured) {
      return callRpc('rpc_duel_join', {
        p_token: getStoredToken(),
        p_code: code,
      });
    }
    return requestLocal('/api/duels/join', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  async getActiveDuel() {
    if (isSupabaseConfigured) {
      return callRpc('rpc_duel_get_active', { p_token: getStoredToken() });
    }
    return requestLocal('/api/duels/active');
  },

  async updateDuel({ title, yearlyGoal, stake }) {
    if (isSupabaseConfigured) {
      return callRpc('rpc_duel_update', {
        p_token: getStoredToken(),
        p_title: title,
        p_yearly_goal: Number(yearlyGoal || 20800),
        p_stake: stake || '',
      });
    }
    return requestLocal('/api/duels/active', {
      method: 'PUT',
      body: JSON.stringify({ title, yearlyGoal, stake }),
    });
  },

  async reactStrategy(txId, emoji) {
    if (isSupabaseConfigured) {
      return callRpc('rpc_strategy_react', {
        p_token: getStoredToken(),
        p_tx_id: Number(txId),
        p_emoji: emoji,
      });
    }
    return requestLocal(`/api/duels/strategies/${txId}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  },

  async getFinanceSummary() {
    if (isSupabaseConfigured) {
      return callRpc('rpc_finance_summary', { p_token: getStoredToken() });
    }
    return requestLocal('/api/finance/summary');
  },

  async createTransaction({
    type,
    amount,
    title,
    category,
    breakdown,
    paidFrom,
    shareInDuel,
    txDate,
  }) {
    if (isSupabaseConfigured) {
      return callRpc('rpc_tx_create', {
        p_token: getStoredToken(),
        p_type: type,
        p_amount: Number(amount),
        p_title: title,
        p_category: category,
        p_breakdown: breakdown || '',
        p_paid_from: paidFrom || 'base',
        p_share_in_duel: shareInDuel !== false,
        p_tx_date: txDate,
      });
    }
    return requestLocal('/api/transactions', {
      method: 'POST',
      body: JSON.stringify({
        type,
        amount,
        title,
        category,
        breakdown,
        paidFrom,
        shareInDuel,
        txDate,
      }),
    });
  },

  async deleteTransaction(id) {
    if (isSupabaseConfigured) {
      return callRpc('rpc_tx_delete', {
        p_token: getStoredToken(),
        p_tx_id: Number(id),
      });
    }
    return requestLocal(`/api/transactions/${id}`, { method: 'DELETE' });
  },

  subscribeDuelUpdates(onUpdate) {
    if (isSupabaseConfigured) {
      const interval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          onUpdate();
        }
      }, 10000);
      return () => clearInterval(interval);
    }

    const es = new EventSource('/api/duels/stream');
    es.addEventListener('update', onUpdate);
    return () => es.close();
  },
};

export function validatePasswordClient(password) {
  const pwd = String(password || '');
  return {
    minLength: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
    hasSpecial: /[^A-Za-z0-9\s]/.test(pwd),
    get isValid() {
      return this.minLength && this.hasUpper && this.hasLower && this.hasNumber && this.hasSpecial;
    },
  };
}

export function formatMoney(value, symbol = '$') {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${num < 0 ? '-' : ''}${symbol}${formatted}`;
}
