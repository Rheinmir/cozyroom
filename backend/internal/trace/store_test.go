package trace

import (
	"net"
	"testing"
	"time"
)

// 26/12: one of the two PgBouncers took connections and let nobody in; the books waited 60 s for it.
func TestConnectGivesUp(t *testing.T) {
	mute, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer mute.Close()
	go func() {
		for {
			if _, err := mute.Accept(); err != nil {
				return
			}
		}
	}()
	db, err := OpenStore("postgres://u:p@" + mute.Addr().String() + "/d?sslmode=disable")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	end := make(chan error, 1)
	go func() { end <- db.Ping() }()
	select {
	case err := <-end:
		if err == nil {
			t.Fatal("a mute database let us in")
		}
	case <-time.After(8 * time.Second):
		t.Fatal("still waiting after 8 s")
	}
}
