#!/bin/bash
# Arranque de la API y del worker cuando systemd no está activo (contenedores o chroot de pruebas).
# En un VPS normal se usan las unidades systemd. Uso: kuravet-sin-systemd start|stop|restart|is-active kuravet-api|kuravet-worker
set -uo pipefail
accion=$1 nombre=$2
case "$nombre" in kuravet-api) script=src/server.js ;; kuravet-worker) script=src/worker.js ;; *) exit 2 ;; esac
pid=/run/$nombre.pid
log=/var/log/$nombre.log
vivo() { [ -f "$pid" ] && kill -0 "$(cat "$pid")" 2>/dev/null; }
detener() { if vivo; then kill "$(cat "$pid")"; for i in $(seq 1 20); do vivo || break; sleep 0.5; done; fi; rm -f "$pid"; }
iniciar() {
  vivo && return 0
  touch "$log"; chown kuravet:kuravet "$log"; chmod 640 "$log"
  cd /opt/kuravet/current/api || exit 1
  # setpriv baja a usuario kuravet y no permite recuperar privilegios
  ( set -a; . /etc/kuravet/kuravet.env; set +a
    exec setpriv --reuid=kuravet --regid=kuravet --init-groups --no-new-privs --inh-caps=-all \
      @NODE@ "$script" >> "$log" 2>&1 ) &
  echo $! > "$pid"
}
case "$accion" in
  start) iniciar ;;
  stop) detener ;;
  restart) detener; iniciar ;;
  is-active) vivo ;;
esac
