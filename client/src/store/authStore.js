import {
  create,
} from "zustand";

import {
  persist,
} from "zustand/middleware";

const useAuthStore =
  create(
    persist(
      (
        set,
        get
      ) => ({
        /*
         * =================================================
         * STATE
         * =================================================
         */

        user: null,

        token: null,

        isAuthenticated:
          false,

        /*
         * =================================================
         * LOGIN
         * =================================================
         */

        login: ({
          user,
          token,
        }) => {
          const safeToken =
            token || null;

          set({
            user:
              user || null,

            token:
              safeToken,

            isAuthenticated:
              Boolean(
                safeToken
              ),
          });
        },

        /*
         * =================================================
         * SET COMPLETE AUTH
         * =================================================
         */

        setAuth: ({
          user,
          token,
        }) => {
          const safeToken =
            token || null;

          set({
            user:
              user || null,

            token:
              safeToken,

            isAuthenticated:
              Boolean(
                safeToken
              ),
          });
        },

        /*
         * =================================================
         * REPLACE CURRENT USER
         * =================================================
         */

        setUser: (
          user
        ) => {
          set({
            user:
              user || null,
          });
        },

        /*
         * =================================================
         * MERGE PROFILE UPDATE
         * =================================================
         */

        updateUser: (
          updatedUser
        ) => {
          if (
            !updatedUser
          ) {
            return;
          }

          set(
            (state) => ({
              user:
                state.user
                  ? {
                      ...state.user,
                      ...updatedUser,
                    }
                  : updatedUser,
            })
          );
        },

        /*
         * =================================================
         * ACCESS TOKEN
         * =================================================
         */

        getToken: () =>
          get().token,

        /*
         * =================================================
         * LOGOUT
         * =================================================
         */

        logout: () => {
          set({
            user: null,

            token: null,

            isAuthenticated:
              false,
          });
        },

        clearAuth: () => {
          set({
            user: null,

            token: null,

            isAuthenticated:
              false,
          });
        },
      }),

      {
        name:
          "elegance-auth",

        partialize: (
          state
        ) => ({
          user:
            state.user,

          token:
            state.token,

          isAuthenticated:
            state
              .isAuthenticated,
        }),
      }
    )
  );

export default useAuthStore;