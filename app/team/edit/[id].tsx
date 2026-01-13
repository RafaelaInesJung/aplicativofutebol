import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, Pressable, ActivityIndicator, Alert, ScrollView, Platform, Image } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../../constants/Colors';
import { supabase } from '../../../lib/supabase';
import { ResponsiveContainer } from '../../../components/ResponsiveContainer';
import { AppHeader } from '../../../components/AppHeader';
import { useTheme } from '../../../context/ThemeContext';

type Member = {
    user_id: string;
    full_name: string;
    role: string;
    avatar_url?: string;
};

export default function EditTeamScreen() {
    const { id } = useLocalSearchParams();
    const [name, setName] = useState('');
    const [maxPlayers, setMaxPlayers] = useState('20');
    const [members, setMembers] = useState<Member[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);
    const { theme, colors } = useTheme();

    useEffect(() => {
        if (id) fetchTeamDetails();
    }, [id]);

    const fetchTeamDetails = async () => {
        try {
            const groupId = Array.isArray(id) ? id[0] : id;
            if (!groupId) {
                setLoading(false);
                return;
            }

            const userId = (await supabase.auth.getUser()).data.user?.id;
            if (!userId) return router.replace('/');
            setCurrentUserId(userId);

            // Fetch Group
            const { data: groupData, error: groupError } = await supabase
                .from('groups')
                .select('*')
                .eq('id', groupId)
                .single();

            if (groupError) throw groupError;
            setName(groupData.name);
            setMaxPlayers(groupData.max_players.toString());

            // Fetch Members
            const { data: membersData, error: membersError } = await supabase
                .from('group_members')
                .select(`
                    user_id,
                    role,
                    profiles(
                        full_name,
                        avatar_url
                    )
                `)
                .eq('group_id', groupId);

            if (membersError) throw membersError;

            const formattedMembers = membersData.map((m: any) => ({
                user_id: m.user_id,
                full_name: m.profiles?.full_name || 'Jogador',
                avatar_url: m.profiles?.avatar_url,
                role: m.role
            }));
            setMembers(formattedMembers);

            const myMember = formattedMembers.find(m => m.user_id === userId);
            if (myMember) setCurrentUserRole(myMember.role);

            // Access Check
            if (myMember?.role !== 'owner' && myMember?.role !== 'captain') {
                Alert.alert('Acesso Negado', 'Apenas administradores podem acessar esta tela.');
                router.back();
            }

        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível carregar os detalhes do time.');
            console.error(error);
            router.back();
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateSettings = async () => {
        if (!name) return Alert.alert('Erro', 'O nome do time não pode estar vazio.');
        setSaving(true);
        try {
            const { error } = await supabase
                .from('groups')
                .update({
                    name,
                    max_players: parseInt(maxPlayers) || 20
                })
                .eq('id', id);

            if (error) throw error;
            Alert.alert('Sucesso', 'Configurações atualizadas!');
        } catch (error: any) {
            Alert.alert('Erro', error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleRemoveMember = async (memberId: string) => {
        const confirmDelete = () => {
            if (Platform.OS === 'web') {
                return window.confirm('Tem certeza que deseja remover este jogador do time?');
            }
            return new Promise((resolve) => {
                Alert.alert(
                    'Remover Membro',
                    'Tem certeza que deseja remover este jogador do time?',
                    [
                        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                        { text: 'REMOVER', style: 'destructive', onPress: () => resolve(true) }
                    ],
                    { cancelable: true }
                );
            });
        };

        const confirmed = await confirmDelete();
        if (!confirmed) return;

        try {
            console.log('Removendo membro:', memberId, 'do grupo:', id);
            const { error } = await supabase
                .from('group_members')
                .delete()
                .eq('group_id', id)
                .eq('user_id', memberId);

            if (error) throw error;
            console.log('Membro removido com sucesso');
            setMembers(prev => prev.filter(m => m.user_id !== memberId));
        } catch (error: any) {
            console.error('Erro ao remover membro:', error);
            Alert.alert('Erro', 'Não foi possível remover o membro.');
        }
    };

    const handlePromoteToCaptain = async (memberId: string) => {
        try {
            const { error } = await supabase
                .from('group_members')
                .update({ role: 'captain' })
                .eq('group_id', id)
                .eq('user_id', memberId);

            if (error) throw error;
            setMembers(prev => prev.map(m => m.user_id === memberId ? { ...m, role: 'captain' } : m));
        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível promover o membro.');
        }
    };

    const handleDemoteToMember = async (memberId: string) => {
        try {
            const { error } = await supabase
                .from('group_members')
                .update({ role: 'member' })
                .eq('group_id', id)
                .eq('user_id', memberId);

            if (error) throw error;
            setMembers(prev => prev.map(m => m.user_id === memberId ? { ...m, role: 'member' } : m));
        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível rebaixar o membro.');
        }
    };

    const handleDeleteTeam = async () => {
        const confirmDelete = () => {
            if (Platform.OS === 'web') {
                return window.confirm('TEM CERTEZA? Esta ação é irreversível e excluirá o time e todas as suas partidas permanentemente.');
            }
            return new Promise((resolve) => {
                Alert.alert(
                    'EXCLUIR TIME',
                    'Esta ação é irreversível e excluirá o time permanentemente. Deseja continuar?',
                    [
                        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                        { text: 'EXCLUIR TUDO', style: 'destructive', onPress: () => resolve(true) }
                    ]
                );
            });
        };

        const confirmed = await confirmDelete();
        if (!confirmed) return;

        setSaving(true);
        try {
            // Delete Group (Cascade will handle members and matches if configured, otherwise we delete them)
            const { error } = await supabase
                .from('groups')
                .delete()
                .eq('id', id);

            if (error) throw error;
            Alert.alert('Sucesso', 'Time excluído com sucesso.');
            router.replace('/dashboard');
        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível excluir o time.');
        } finally {
            setSaving(false);
        }
    };

    const isOwner = currentUserRole === 'owner';

    if (loading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <AppHeader title="CONFIGURAÇÕES" showBack={true} />
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={Colors.brand.gold} />
                </View>
            </SafeAreaView>
        );
    }

    if (!name) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <AppHeader title="CONFIGURAÇÕES" showBack={true} />
                <View style={styles.loadingContainer}>
                    <Text style={{ color: colors.text }}>Erro ao carregar configurações do time.</Text>
                    <Pressable onPress={() => router.back()} style={[styles.saveButton, { marginTop: 20 }]}>
                        <Text style={styles.saveButtonText}>VOLTAR</Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <AppHeader title="CONFIGURAÇÕES" showBack={true} showLogout={true} />
            <ResponsiveContainer>
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <View style={styles.content}>

                        <View style={styles.section}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>DADOS DO TIME</Text>
                            <View style={styles.card}>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>NOME DO TIME</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={name}
                                        onChangeText={setName}
                                        placeholder="Nome do time"
                                        placeholderTextColor="#999"
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>MÁXIMO DE JOGADORES</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={maxPlayers}
                                        onChangeText={setMaxPlayers}
                                        keyboardType="numeric"
                                        placeholder="20"
                                        placeholderTextColor="#999"
                                    />
                                </View>

                                <Pressable
                                    style={[styles.saveButton, saving && { opacity: 0.7 }]}
                                    onPress={handleUpdateSettings}
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <ActivityIndicator color="#000" />
                                    ) : (
                                        <Text style={styles.saveButtonText}>SALVAR ALTERAÇÕES</Text>
                                    )}
                                </Pressable>
                            </View>
                        </View>

                        <View style={styles.section}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>GERENCIAR MEMBROS</Text>
                            <View style={styles.membersList}>
                                {members.map(member => (
                                    <View key={member.user_id} style={styles.memberCard}>
                                        <View style={styles.memberInfo}>
                                            {member.avatar_url ? (
                                                <Image source={{ uri: member.avatar_url }} style={styles.avatar} />
                                            ) : (
                                                <View style={[styles.avatar, { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }]}>
                                                    <Text style={{ color: '#fff' }}>{member.full_name.charAt(0)}</Text>
                                                </View>
                                            )}
                                            <View>
                                                <Text style={styles.memberName}>{member.full_name}</Text>
                                                <Text style={styles.memberRole}>
                                                    {member.role === 'owner' ? 'Dono' : member.role === 'captain' ? 'Capitão' : 'Jogador'}
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.memberActions}>
                                            {/* Don't allow anyone to manage the owner and don't manage self here */}
                                            {member.role !== 'owner' && member.user_id !== currentUserId && (
                                                <>
                                                    {/* Role Management: Now Owners AND Captains can promote/demote */}
                                                    {(isOwner || currentUserRole === 'captain') && (
                                                        member.role === 'member' ? (
                                                            <Pressable style={styles.actionBtn} onPress={() => handlePromoteToCaptain(member.user_id)}>
                                                                <Text style={styles.promoteText}>ADICIONAR ADM</Text>
                                                            </Pressable>
                                                        ) : (
                                                            <Pressable style={styles.actionBtn} onPress={() => handleDemoteToMember(member.user_id)}>
                                                                <Text style={styles.demoteText}>REMOVER ADM</Text>
                                                            </Pressable>
                                                        )
                                                    )}

                                                    {/* Kicking: Owners can kick anyone (except self). Captains can kick anyone (except Owner and self). */}
                                                    {(isOwner || currentUserRole === 'captain') && (
                                                        <Pressable style={styles.kickBtn} onPress={() => handleRemoveMember(member.user_id)}>
                                                            <Text style={styles.kickText}>EXCLUIR</Text>
                                                        </Pressable>
                                                    )}
                                                </>
                                            )}
                                        </View>
                                    </View>
                                ))}
                            </View>
                        </View>

                        {isOwner && (
                            <Pressable
                                style={styles.deleteTeamButton}
                                onPress={handleDeleteTeam}
                                disabled={saving}
                            >
                                <Text style={styles.deleteTeamText}>EXCLUIR TIME PERMANENTEMENTE</Text>
                            </Pressable>
                        )}

                    </View>
                </ScrollView>
            </ResponsiveContainer>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
    },
    content: {
        padding: 24,
        maxWidth: 800,
        width: '100%',
        alignSelf: 'center',
    },
    section: {
        marginBottom: 32,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '900',
        marginBottom: 16,
        letterSpacing: 1,
    },
    card: {
        backgroundColor: Colors.brand.purple,
        padding: 24,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
    },
    inputGroup: {
        marginBottom: 20,
    },
    label: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    input: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        color: '#fff',
        padding: 14,
        borderRadius: 12,
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.2)',
    },
    saveButton: {
        backgroundColor: Colors.brand.gold,
        padding: 16,
        borderRadius: 14,
        alignItems: 'center',
        marginTop: 8,
    },
    saveButtonText: {
        fontWeight: '900',
        color: '#000',
        fontSize: 14,
    },
    membersList: {
        gap: 12,
    },
    memberCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#4b0082',
        padding: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.1)',
    },
    memberInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#fff',
    },
    memberName: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 14,
    },
    memberRole: {
        color: '#aaa',
        fontSize: 11,
    },
    memberActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    actionBtn: {
        backgroundColor: 'rgba(255,215,0,0.1)',
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
    },
    promoteText: {
        color: Colors.brand.gold,
        fontSize: 10,
        fontWeight: 'bold',
    },
    demoteText: {
        color: '#ff4444',
        fontSize: 10,
        fontWeight: 'bold',
    },
    kickBtn: {
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 6,
        backgroundColor: 'rgba(255,68,68,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,68,68,0.3)',
    },
    kickText: {
        color: '#ff4444',
        fontSize: 12,
        fontWeight: 'bold',
    },
    deleteTeamButton: {
        marginTop: 40,
        marginBottom: 60,
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#ff4444',
        alignItems: 'center',
    },
    deleteTeamText: {
        color: '#ff4444',
        fontWeight: 'bold',
        fontSize: 13,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    }
});
